#include <Arduino.h>
#include <ArduinoJson.h>
#include <AsyncTCP.h>
#include <DNSServer.h>
#include <ESPAsyncWebServer.h>
#include <ESPmDNS.h>
#include <LittleFS.h>
#include <WiFi.h>
#include <esp_netif.h>
#include <esp_system.h>

#ifndef ARCADE_OWNER_NAME
#define ARCADE_OWNER_NAME "Player"
#endif

#ifndef ARCADE_WIFI_PASS
#define ARCADE_WIFI_PASS "keychainarcade"
#endif

namespace {

constexpr uint8_t led_pin = 15;
constexpr uint16_t dns_port = 53;
constexpr uint16_t http_port = 80;
constexpr const char* ap_hostname = "keychain-arcade";
constexpr const char* saves_dir = "/saves";
constexpr const char* scores_path = "/scores.json";
constexpr size_t max_leaderboard_entries = 10;

constexpr size_t max_save_bytes = 32768;
constexpr size_t max_state_bytes = 163840;
constexpr size_t max_slots_meta_bytes = 24576;
constexpr size_t min_free_flash_bytes = 65536;
constexpr size_t max_save_files = 18;
constexpr size_t max_users = 3;
constexpr size_t max_state_slots = 4;
constexpr size_t max_user_len = 16;
constexpr size_t max_game_len = 32;
constexpr size_t max_ws_clients = 6;
constexpr size_t max_room_players = 6;

const IPAddress ap_ip(192, 168, 4, 1);
const IPAddress ap_subnet(255, 255, 255, 0);

DNSServer dns_server;
AsyncWebServer web_server(http_port);
AsyncWebSocket ws_server("/ws");

struct ws_client_slot {
    uint32_t client_id = 0;
    String room_game;
    String user_name;
    String rx_buf;
    uint8_t player_id = 0;
    unsigned long last_seen_ms = 0;
    bool in_use = false;
};

struct ws_room_cache {
    String room_game;
    uint32_t seed = 0;
    String users[max_room_players];
    String states[max_room_players];
    uint8_t max_players = 2;
    bool started = false;
    bool active = false;
};

constexpr size_t max_ws_rooms = 16;
ws_client_slot ws_slots[max_ws_clients];
ws_room_cache ws_rooms[max_ws_rooms];
unsigned long last_ws_ping_ms = 0;

struct save_upload_ctx {
    File file;
    String file_path;
    size_t written = 0;
    size_t max_bytes = max_save_bytes;
    bool failed = false;
    uint16_t status_code = 200;
    String error_msg;
};

volatile bool save_blink_requested = false;
unsigned long save_blink_end_ms = 0;

bool is_valid_token(const String& value, size_t max_len) {
    if (value.length() == 0 || value.length() > max_len) {
        return false;
    }
    for (size_t i = 0; i < value.length(); ++i) {
        const char c = value.charAt(i);
        const bool is_alpha = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
        const bool is_digit = (c >= '0' && c <= '9');
        const bool is_sep = (c == '_' || c == '-');
        if (!is_alpha && !is_digit && !is_sep) {
            return false;
        }
    }
    return true;
}

void trigger_save_blink();

size_t count_save_files() {
    size_t count = 0;
    File dir = LittleFS.open(saves_dir);
    if (!dir || !dir.isDirectory()) {
        return 0;
    }
    File entry = dir.openNextFile();
    while (entry) {
        if (!entry.isDirectory()) {
            String name = entry.name();
            if (name.endsWith(".sav")) {
                ++count;
            }
        }
        entry = dir.openNextFile();
    }
    return count;
}

String build_save_path(const String& user, const String& game) {
    return String(saves_dir) + "/" + user + "_" + game + ".sav";
}

String build_state_path(const String& user, uint8_t slot) {
    return String(saves_dir) + "/" + user + "_slot" + String(slot) + ".state.gz";
}

String build_slots_path(const String& user) {
    return String(saves_dir) + "/" + user + "_slots.json";
}

bool is_user_save_file(const String& base) {
    return base.endsWith(".sav") || base.endsWith(".state.gz") || base.endsWith("_slots.json");
}

String extract_base_name(const String& full_name) {
    int slash_idx = full_name.lastIndexOf('/');
    return slash_idx >= 0 ? full_name.substring(slash_idx + 1) : full_name;
}

void collect_saved_users(JsonArray users) {
    File dir = LittleFS.open(saves_dir);
    if (!dir || !dir.isDirectory()) return;
    File entry = dir.openNextFile();
    while (entry) {
        if (!entry.isDirectory()) {
            String base = extract_base_name(entry.name());
            if (is_user_save_file(base)) {
                int sep_idx = base.indexOf('_');
                if (sep_idx > 0) {
                    String user = base.substring(0, sep_idx);
                    bool exists = false;
                    for (JsonVariant v : users) {
                        if (v.as<String>() == user) {
                            exists = true;
                            break;
                        }
                    }
                    if (!exists) {
                        users.add(user);
                    }
                }
            }
        }
        entry = dir.openNextFile();
    }
}

bool is_user_allowed_to_save(const String& user) {
    JsonDocument doc;
    JsonArray users = doc.to<JsonArray>();
    collect_saved_users(users);
    for (JsonVariant v : users) {
        if (v.as<String>() == user) {
            return true;
        }
    }
    return users.size() < max_users;
}

bool has_flash_space_for(const String& path, size_t incoming_bytes) {
    const size_t total_b = LittleFS.totalBytes();
    const size_t used_b = LittleFS.usedBytes();
    const size_t free_b = total_b > used_b ? (total_b - used_b) : 0;
    size_t old_size = 0;
    if (LittleFS.exists(path)) {
        File existing = LittleFS.open(path, FILE_READ);
        if (existing) {
            old_size = existing.size();
            existing.close();
        }
    }
    return (free_b + old_size) >= (incoming_bytes + min_free_flash_bytes);
}

void finish_stream_upload(AsyncWebServerRequest* request) {
    auto* ctx = static_cast<save_upload_ctx*>(request->_tempObject);
    if (ctx == nullptr) {
        request->send(400, "application/json", "{\"error\":\"Empty body\"}");
        return;
    }
    if (ctx->file) {
        ctx->file.close();
    }
    const bool failed = ctx->failed;
    const uint16_t code = ctx->status_code;
    const String err_msg = ctx->error_msg;
    const size_t written = ctx->written;
    delete ctx;
    request->_tempObject = nullptr;

    if (failed) {
        request->send(code, "application/json", "{\"error\":\"" + err_msg + "\"}");
        return;
    }
    trigger_save_blink();
    request->send(200, "application/json", "{\"ok\":true,\"bytes\":" + String(written) + "}");
}

void write_stream_chunk(AsyncWebServerRequest* request, uint8_t* data, size_t len, size_t index, size_t total) {
    auto* ctx = static_cast<save_upload_ctx*>(request->_tempObject);
    if (ctx == nullptr || ctx->failed) return;

    if (ctx->written + len > ctx->max_bytes) {
        ctx->failed = true;
        ctx->status_code = 413;
        ctx->error_msg = "Payload exceeds limit";
        ctx->file.close();
        LittleFS.remove(ctx->file_path);
        return;
    }

    const size_t bytes_written = ctx->file.write(data, len);
    if (bytes_written != len) {
        ctx->failed = true;
        ctx->status_code = 507;
        ctx->error_msg = "Flash write error (storage full?)";
        ctx->file.close();
        LittleFS.remove(ctx->file_path);
        return;
    }
    ctx->written += bytes_written;

    if (index + len >= total) {
        ctx->file.close();
    }
}

save_upload_ctx* begin_stream_upload(
    AsyncWebServerRequest* request,
    const String& user,
    const String& path,
    size_t max_bytes,
    size_t total,
    bool check_sav_limit) {
    auto* ctx = new save_upload_ctx();
    ctx->max_bytes = max_bytes;
    request->_tempObject = ctx;
    request->onDisconnect([request]() {
        auto* stale_ctx = static_cast<save_upload_ctx*>(request->_tempObject);
        if (stale_ctx != nullptr) {
            if (stale_ctx->file) {
                stale_ctx->file.close();
            }
            delete stale_ctx;
            request->_tempObject = nullptr;
        }
    });

    if (total == 0 || total > max_bytes) {
        ctx->failed = true;
        ctx->status_code = 413;
        ctx->error_msg = "Size exceeds " + String(max_bytes) + " bytes";
        return ctx;
    }

    if (!is_user_allowed_to_save(user)) {
        ctx->failed = true;
        ctx->status_code = 403;
        ctx->error_msg = "Saved user limit (" + String(max_users) + ") reached. Delete a user or play as Guest.";
        return ctx;
    }

    if (!has_flash_space_for(path, total)) {
        ctx->failed = true;
        ctx->status_code = 507;
        ctx->error_msg = "Not enough flash space left. Delete an old slot or user.";
        return ctx;
    }

    if (check_sav_limit && !LittleFS.exists(path) && count_save_files() >= max_save_files) {
        ctx->failed = true;
        ctx->status_code = 507;
        ctx->error_msg = "Save file limit reached";
        return ctx;
    }

    ctx->file_path = path;
    ctx->file = LittleFS.open(path, FILE_WRITE);
    if (!ctx->file) {
        ctx->failed = true;
        ctx->status_code = 500;
        ctx->error_msg = "Failed to open file for writing";
        return ctx;
    }
    return ctx;
}

void trigger_save_blink() {
    save_blink_requested = true;
}

void update_led_state() {
    const unsigned long now = millis();
    if (save_blink_requested) {
        save_blink_requested = false;
        save_blink_end_ms = now + 240;
        digitalWrite(led_pin, LOW);
        return;
    }
    if (save_blink_end_ms != 0) {
        if (static_cast<long>(now - save_blink_end_ms) >= 0) {
            save_blink_end_ms = 0;
            digitalWrite(led_pin, HIGH);
        } else {
            const unsigned long elapsed = 240 - (save_blink_end_ms - now);
            digitalWrite(led_pin, (elapsed / 60) % 2 == 0 ? LOW : HIGH);
        }
    }
}

ws_client_slot* find_slot_by_id(uint32_t client_id) {
    for (size_t i = 0; i < max_ws_clients; ++i) {
        if (ws_slots[i].in_use && ws_slots[i].client_id == client_id) {
            return &ws_slots[i];
        }
    }
    return nullptr;
}

ws_client_slot* allocate_slot(uint32_t client_id) {
    ws_client_slot* existing = find_slot_by_id(client_id);
    if (existing != nullptr) {
        existing->last_seen_ms = millis();
        return existing;
    }
    for (size_t i = 0; i < max_ws_clients; ++i) {
        if (!ws_slots[i].in_use) {
            ws_slots[i].in_use = true;
            ws_slots[i].client_id = client_id;
            ws_slots[i].room_game = "";
            ws_slots[i].user_name = "";
            ws_slots[i].player_id = 0;
            ws_slots[i].last_seen_ms = millis();
            return &ws_slots[i];
        }
    }
    return nullptr;
}

ws_room_cache* find_room_cache(const String& game) {
    for (size_t i = 0; i < max_ws_rooms; ++i) {
        if (ws_rooms[i].active && ws_rooms[i].room_game == game) {
            return &ws_rooms[i];
        }
    }
    return nullptr;
}

size_t count_room_clients(const String& game) {
    size_t count = 0;
    for (size_t i = 0; i < max_ws_clients; ++i) {
        if (ws_slots[i].in_use && ws_slots[i].room_game == game) {
            ++count;
        }
    }
    return count;
}

ws_room_cache* get_or_create_room_cache(const String& game) {
    ws_room_cache* existing = find_room_cache(game);
    if (existing != nullptr) {
        return existing;
    }
    int target_idx = -1;
    for (size_t i = 0; i < max_ws_rooms; ++i) {
        if (!ws_rooms[i].active) {
            target_idx = static_cast<int>(i);
            break;
        }
    }
    if (target_idx < 0) {
        for (size_t i = 0; i < max_ws_rooms; ++i) {
            if (!ws_rooms[i].started && count_room_clients(ws_rooms[i].room_game) == 0) {
                target_idx = static_cast<int>(i);
                break;
            }
        }
    }
    if (target_idx < 0) {
        for (size_t i = 0; i < max_ws_rooms; ++i) {
            if (count_room_clients(ws_rooms[i].room_game) == 0) {
                target_idx = static_cast<int>(i);
                break;
            }
        }
    }
    if (target_idx >= 0) {
        ws_room_cache& slot = ws_rooms[target_idx];
        slot.active = true;
        slot.room_game = game;
        slot.seed = esp_random() & 0x7FFFFFFF;
        slot.max_players = 2;
        slot.started = false;
        for (size_t j = 0; j < max_room_players; ++j) {
            slot.users[j] = "";
            slot.states[j] = "";
        }
        return &slot;
    }
    return nullptr;
}

void clear_room_cache(const String& game) {
    ws_room_cache* rc = find_room_cache(game);
    if (rc != nullptr) {
        rc->active = false;
        rc->room_game = "";
        rc->seed = 0;
        rc->started = false;
        for (size_t i = 0; i < max_room_players; ++i) {
            rc->users[i] = "";
            rc->states[i] = "";
        }
    }
}

void send_json_to_client(uint32_t client_id, const JsonDocument& doc) {
    String out;
    serializeJson(doc, out);
    ws_server.text(client_id, out);
}

void send_room_lobby(const String& game) {
    ws_room_cache* rc = find_room_cache(game);
    if (rc == nullptr) return;
    JsonDocument msg;
    msg["action"] = "room_lobby";
    msg["game"] = game;
    msg["max_players"] = rc->max_players;
    JsonArray players = msg["players"].to<JsonArray>();
    for (size_t i = 0; i < max_ws_clients; ++i) {
        const ws_client_slot& participant = ws_slots[i];
        if (!participant.in_use || participant.room_game != game) continue;
        JsonObject p = players.add<JsonObject>();
        p["player_id"] = participant.player_id;
        p["user"] = participant.user_name;
        p["name"] = participant.user_name;
        p["host"] = participant.player_id == 1;
    }
    msg["count"] = players.size();
    for (size_t i = 0; i < max_ws_clients; ++i) {
        if (ws_slots[i].in_use && ws_slots[i].room_game == game) {
            JsonDocument personal;
            personal.set(msg);
            personal["player_id"] = ws_slots[i].player_id;
            personal["host"] = ws_slots[i].player_id == 1;
            send_json_to_client(ws_slots[i].client_id, personal);
        }
    }
}

void send_room_ready(const String& game) {
    ws_room_cache* rc = find_room_cache(game);
    if (rc == nullptr) return;
    rc->started = true;
    JsonDocument base;
    base["action"] = "room_ready";
    base["game"] = game;
    base["seed"] = rc->seed;
    base["max_players"] = rc->max_players;
    JsonArray players = base["players"].to<JsonArray>();
    JsonArray names = base["p_users"].to<JsonArray>();
    for (size_t i = 0; i < max_ws_clients; ++i) {
        const ws_client_slot& participant = ws_slots[i];
        if (!participant.in_use || participant.room_game != game) continue;
        JsonObject p = players.add<JsonObject>();
        p["player_id"] = participant.player_id;
        p["user"] = participant.user_name;
        p["name"] = participant.user_name;
        p["host"] = participant.player_id == 1;
        names.add(participant.user_name);
    }
    base["count"] = players.size();
    base["p1_user"] = rc->users[0];
    base["p2_user"] = rc->users[1];
    for (size_t i = 0; i < max_ws_clients; ++i) {
        const ws_client_slot& participant = ws_slots[i];
        if (!participant.in_use || participant.room_game != game) continue;
        JsonDocument personal;
        personal.set(base);
        personal["player_id"] = participant.player_id;
        personal["host"] = participant.player_id == 1;
        const String& saved = rc->states[participant.player_id - 1];
        if (saved.length() > 0) personal["saved_state"] = saved;
        send_json_to_client(participant.client_id, personal);
    }
}

void send_player_ready(const ws_client_slot* participant) {
    if (participant == nullptr || participant->player_id == 0) return;
    ws_room_cache* rc = find_room_cache(participant->room_game);
    if (rc == nullptr) return;
    JsonDocument ready;
    ready["action"] = "room_ready";
    ready["game"] = participant->room_game;
    ready["seed"] = rc->seed;
    ready["max_players"] = rc->max_players;
    ready["player_id"] = participant->player_id;
    ready["host"] = participant->player_id == 1;
    JsonArray players = ready["players"].to<JsonArray>();
    JsonArray names = ready["p_users"].to<JsonArray>();
    for (uint8_t id = 1; id <= rc->max_players; ++id) {
        for (size_t i = 0; i < max_ws_clients; ++i) {
            const ws_client_slot& p = ws_slots[i];
            if (!p.in_use || p.room_game != participant->room_game || p.player_id != id) continue;
            JsonObject entry = players.add<JsonObject>();
            entry["player_id"] = id;
            entry["user"] = p.user_name;
            entry["name"] = p.user_name;
            entry["host"] = id == 1;
            names.add(p.user_name);
            break;
        }
    }
    ready["count"] = players.size();
    ready["p1_user"] = rc->users[0];
    ready["p2_user"] = rc->users[1];
    const String& saved = rc->states[participant->player_id - 1];
    if (saved.length() > 0) ready["saved_state"] = saved;
    send_json_to_client(participant->client_id, ready);
}

void leave_current_room(ws_client_slot* slot) {
    if (slot == nullptr || slot->room_game.length() == 0) {
        return;
    }
    const String prev_game = slot->room_game;
    slot->room_game = "";
    ws_room_cache* rc = find_room_cache(prev_game);
    for (size_t i = 0; i < max_ws_clients; ++i) {
        if (ws_slots[i].in_use && ws_slots[i].room_game == prev_game) {
            JsonDocument msg;
            msg["action"] = "opponent_left";
            msg["player_id"] = slot->player_id;
            msg["user"] = slot->user_name;
            send_json_to_client(ws_slots[i].client_id, msg);
        }
    }
    if (rc != nullptr && !rc->started && slot->player_id == 1) {
        ws_client_slot* next_host = nullptr;
        for (size_t i = 0; i < max_ws_clients; ++i) {
            if (ws_slots[i].in_use && ws_slots[i].room_game == prev_game &&
                (next_host == nullptr || ws_slots[i].player_id < next_host->player_id)) {
                next_host = &ws_slots[i];
            }
        }
        if (next_host != nullptr) {
            const uint8_t former_id = next_host->player_id;
            const String former_host = rc->users[0];
            const String former_host_state = rc->states[0];
            rc->users[0] = next_host->user_name;
            rc->states[0] = rc->states[former_id - 1];
            rc->users[former_id - 1] = former_host;
            rc->states[former_id - 1] = former_host_state;
            next_host->player_id = 1;
        }
    }
    if (rc != nullptr && !rc->started) {
        if (count_room_clients(prev_game) == 0) {
            clear_room_cache(prev_game);
        } else {
            send_room_lobby(prev_game);
        }
    }
    slot->player_id = 0;
}

void purge_dead_ws_slots() {
    const unsigned long now = millis();
    for (size_t i = 0; i < max_ws_clients; ++i) {
        if (!ws_slots[i].in_use) {
            continue;
        }
        const bool gone = !ws_server.hasClient(ws_slots[i].client_id);
        const bool timed_out = (now - ws_slots[i].last_seen_ms) > 15000UL;
        if (gone || timed_out) {
            const uint32_t dead_id = ws_slots[i].client_id;
            leave_current_room(&ws_slots[i]);
            ws_slots[i].in_use = false;
            ws_slots[i].client_id = 0;
            ws_slots[i].user_name = "";
            if (!gone) {
                ws_server.close(dead_id, 1001, "Timeout");
            }
        }
    }
}

void handle_ws_message(AsyncWebSocketClient* client, uint8_t* data, size_t len) {
    JsonDocument doc;
    DeserializationError err = deserializeJson(doc, data, len);
    if (err) {
        return;
    }

    ws_client_slot* slot = find_slot_by_id(client->id());
    if (slot == nullptr) {
        slot = allocate_slot(client->id());
        if (slot == nullptr) {
            return;
        }
    }
    slot->last_seen_ms = millis();

    const char* action_cstr = doc["action"] | "";
    String action(action_cstr);

    if (action == "join_room") {
        purge_dead_ws_slots();
        String game = doc["game"] | "";
        String user = doc["user"] | "Player";
        if (!is_valid_token(game, max_game_len)) {
            JsonDocument err_doc;
            err_doc["action"] = "error";
            err_doc["message"] = "Invalid game id";
            send_json_to_client(client->id(), err_doc);
            return;
        }
        if (!is_valid_token(user, max_user_len)) {
            user = "Player";
        }

        leave_current_room(slot);
        slot->user_name = user;
        ws_room_cache* rc = get_or_create_room_cache(game);
        if (rc == nullptr) {
            JsonDocument full_doc;
            full_doc["action"] = "room_full";
            full_doc["game"] = game;
            send_json_to_client(client->id(), full_doc);
            return;
        }
        const uint8_t room_limit =
            (game == "reactionduel" || game == "2048race" || game == "minesweeper" ||
             game == "slingshotgolf" || game == "dotsboxes" || game == "tron" ||
             game == "flicksumo" || game == "lode_runner") ? 6 : 2;
        rc->max_players = room_limit;

        // A returning user keeps their player number and per-player saved state.
        for (size_t i = 0; i < max_ws_clients; ++i) {
            if (ws_slots[i].in_use &&
                ws_slots[i].client_id != slot->client_id &&
                ws_slots[i].room_game == game &&
                ws_slots[i].user_name == user) {
                const uint32_t old_id = ws_slots[i].client_id;
                slot->player_id = ws_slots[i].player_id;
                ws_slots[i].room_game = "";
                ws_slots[i].in_use = false;
                ws_slots[i].client_id = 0;
                ws_server.close(old_id, 1000, "Rejoined");
            }
        }

        size_t room_count = count_room_clients(game);
        if (room_count == 0) {
            bool returning_user = false;
            for (size_t i = 0; i < max_room_players; ++i) {
                if (rc->users[i] == user) returning_user = true;
            }
            if (!returning_user) {
                clear_room_cache(game);
                rc = get_or_create_room_cache(game);
                if (rc == nullptr) return;
                rc->max_players = room_limit;
            }
        }

        uint8_t assigned_id = slot->player_id;
        if (assigned_id == 0) {
            for (size_t i = 0; i < max_room_players; ++i) {
                if (rc->users[i] == user) {
                    assigned_id = static_cast<uint8_t>(i + 1);
                    break;
                }
            }
        }
        if (rc->started && assigned_id == 0) {
            JsonDocument full_doc;
            full_doc["action"] = "room_full";
            full_doc["game"] = game;
            send_json_to_client(client->id(), full_doc);
            return;
        }
        if (assigned_id == 0) {
            for (size_t i = 0; i < room_limit; ++i) {
                bool connected = false;
                for (size_t j = 0; j < max_ws_clients; ++j) {
                    if (ws_slots[j].in_use && ws_slots[j].room_game == game &&
                        ws_slots[j].player_id == i + 1) {
                        connected = true;
                        break;
                    }
                }
                if (!connected) {
                    assigned_id = static_cast<uint8_t>(i + 1);
                    rc->states[i] = "";
                    break;
                }
            }
        }
        if (assigned_id == 0) {
            JsonDocument full_doc;
            full_doc["action"] = "room_full";
            full_doc["game"] = game;
            send_json_to_client(client->id(), full_doc);
            return;
        }
        slot->room_game = game;
        slot->player_id = assigned_id;
        rc->users[assigned_id - 1] = user;
        if (room_count == 0 && assigned_id != 1 && !rc->started) {
            String former_host = rc->users[0];
            String former_host_state = rc->states[0];
            rc->users[0] = rc->users[assigned_id - 1];
            rc->states[0] = rc->states[assigned_id - 1];
            rc->users[assigned_id - 1] = former_host;
            rc->states[assigned_id - 1] = former_host_state;
            assigned_id = 1;
            slot->player_id = 1;
        }

        room_count = count_room_clients(game);
        if (rc->started) {
            JsonDocument rejoined;
            rejoined["action"] = "opponent_rejoined";
            rejoined["game"] = game;
            rejoined["p1_user"] = rc->users[0];
            rejoined["p2_user"] = rc->users[1];
            for (size_t i = 0; i < max_ws_clients; ++i) {
                if (ws_slots[i].in_use && ws_slots[i].room_game == game &&
                    ws_slots[i].client_id != slot->client_id) {
                    send_json_to_client(ws_slots[i].client_id, rejoined);
                }
            }
            send_player_ready(slot);
        } else if (room_limit == 2 && room_count >= 2) {
            send_room_ready(game);
        } else {
            send_room_lobby(game);
        }
    } else if (action == "lobby_start" || action == "start_game" || action == "start_room") {
        if (slot->room_game.length() == 0 || slot->player_id != 1) return;
        ws_room_cache* rc = find_room_cache(slot->room_game);
        if (rc == nullptr || rc->started || count_room_clients(slot->room_game) < 2) return;
        send_room_ready(slot->room_game);
    } else if (action == "leave_room") {
        leave_current_room(slot);
    } else if (action == "save_state") {
        if (slot->room_game.length() == 0 || slot->player_id == 0) {
            return;
        }
        ws_room_cache* rc = find_room_cache(slot->room_game);
        if (rc == nullptr) {
            return;
        }
        String serialized;
        serializeJson(doc["state"], serialized);
        if (serialized.length() <= 2048) {
            rc->states[slot->player_id - 1] = serialized;
        }
    } else if (action == "clear_state") {
        ws_room_cache* rc = find_room_cache(slot->room_game);
        if (rc != nullptr) {
            for (size_t i = 0; i < max_room_players; ++i) rc->states[i] = "";
        }
    } else if (action == "game_msg") {
        if (slot->room_game.length() == 0) return;
        JsonDocument relay_doc;
        relay_doc["action"] = "game_msg";
        relay_doc["from"] = slot->player_id;
        relay_doc["payload"] = doc["payload"];
        for (size_t i = 0; i < max_ws_clients; ++i) {
            if (ws_slots[i].in_use &&
                ws_slots[i].client_id != slot->client_id &&
                ws_slots[i].room_game == slot->room_game) {
                send_json_to_client(ws_slots[i].client_id, relay_doc);
            }
        }
    } else if (action == "new_seed") {
        if (slot->room_game.length() == 0) return;
        ws_room_cache* rc = find_room_cache(slot->room_game);
        if (rc == nullptr) return;
        const uint32_t next_seed = esp_random() & 0x7FFFFFFF;
        rc->seed = next_seed;
        JsonDocument seed_doc;
        seed_doc["action"] = "seed_update";
        seed_doc["seed"] = next_seed;
        for (size_t i = 0; i < max_ws_clients; ++i) {
            if (ws_slots[i].in_use && ws_slots[i].room_game == slot->room_game) {
                send_json_to_client(ws_slots[i].client_id, seed_doc);
            }
        }
    }
}

void on_ws_event(
    AsyncWebSocket* server,
    AsyncWebSocketClient* client,
    AwsEventType type,
    void* arg,
    uint8_t* data,
    size_t len) {
    (void)server;
    switch (type) {
        case WS_EVT_CONNECT: {
            purge_dead_ws_slots();
            ws_client_slot* slot = allocate_slot(client->id());
            if (slot == nullptr) {
                client->close(1013, "Server full");
            }
            break;
        }
        case WS_EVT_DISCONNECT: {
            ws_client_slot* slot = find_slot_by_id(client->id());
            if (slot != nullptr) {
                leave_current_room(slot);
                slot->in_use = false;
                slot->client_id = 0;
                slot->user_name = "";
                slot->rx_buf = "";
            }
            break;
        }
        case WS_EVT_DATA: {
            const AwsFrameInfo* info = static_cast<AwsFrameInfo*>(arg);
            if (info->opcode != WS_TEXT && info->opcode != WS_CONTINUATION) {
                break;
            }
            if (info->final && info->index == 0 && info->len == len) {
                handle_ws_message(client, data, len);
                break;
            }
            ws_client_slot* slot = find_slot_by_id(client->id());
            if (slot == nullptr) {
                break;
            }
            if (info->index == 0) {
                slot->rx_buf = "";
                if (info->len <= 4096) {
                    slot->rx_buf.reserve(info->len);
                }
            }
            if (slot->rx_buf.length() + len <= 4096) {
                slot->rx_buf.concat(reinterpret_cast<const char*>(data), len);
            }
            if (info->final && (info->index + len) == info->len) {
                handle_ws_message(
                    client,
                    reinterpret_cast<uint8_t*>(const_cast<char*>(slot->rx_buf.c_str())),
                    slot->rx_buf.length());
                slot->rx_buf = "";
            }
            break;
        }
        case WS_EVT_PONG: {
            ws_client_slot* slot = find_slot_by_id(client->id());
            if (slot != nullptr) {
                slot->last_seen_ms = millis();
            }
            break;
        }
        case WS_EVT_ERROR:
        default:
            break;
    }
}

struct score_entry {
    String user;
    double score = 0.0;
    String label;
};

void load_scores_doc(JsonDocument& doc) {
    if (LittleFS.exists(scores_path)) {
        File f = LittleFS.open(scores_path, FILE_READ);
        if (f && f.size() <= 16384) {
            DeserializationError err = deserializeJson(doc, f);
            f.close();
            if (!err && doc.is<JsonObject>()) {
                return;
            }
        } else if (f) {
            f.close();
        }
    }
    doc.to<JsonObject>();
}

bool save_scores_doc(const JsonDocument& doc) {
    if (!LittleFS.exists(scores_path)) {
        const size_t free_bytes = LittleFS.totalBytes() - LittleFS.usedBytes();
        if (free_bytes <= 16384) {
            return false;
        }
    }
    File f = LittleFS.open(scores_path, FILE_WRITE);
    if (!f) {
        return false;
    }
    const size_t written = serializeJson(doc, f);
    f.close();
    if (written > 0) {
        trigger_save_blink();
        return true;
    }
    return false;
}

void setup_api_routes() {
    web_server.on("/api/ping", HTTP_GET, [](AsyncWebServerRequest* request) {
        AsyncWebServerResponse* response = request->beginResponse(200, "text/plain", "ok");
        response->addHeader("Cache-Control", "no-store");
        request->send(response);
    });

    web_server.on("/api/status", HTTP_GET, [](AsyncWebServerRequest* request) {
        const float temp_c = temperatureRead();
        JsonDocument doc;
        doc["temp_c"] = roundf(temp_c * 10.0f) / 10.0f;
        String out;
        serializeJson(doc, out);
        request->send(200, "application/json", out);
    });

    web_server.on("/api/users", HTTP_GET, [](AsyncWebServerRequest* request) {
        JsonDocument doc;
        JsonArray users = doc.to<JsonArray>();
        collect_saved_users(users);

        JsonDocument scores_doc;
        load_scores_doc(scores_doc);
        for (JsonPair kv : scores_doc.as<JsonObject>()) {
            if (!kv.value().is<JsonArray>()) continue;
            for (JsonVariant item : kv.value().as<JsonArray>()) {
                String user = item["user"] | "";
                if (!is_valid_token(user, max_user_len)) continue;
                bool exists = false;
                for (JsonVariant v : users) {
                    if (v.as<String>() == user) {
                        exists = true;
                        break;
                    }
                }
                if (!exists) {
                    users.add(user);
                }
            }
        }

        String out;
        serializeJson(doc, out);
        request->send(200, "application/json", out);
    });

    web_server.on("/api/storage", HTTP_GET, [](AsyncWebServerRequest* request) {
        JsonDocument doc;
        const size_t total_b = LittleFS.totalBytes();
        const size_t used_b = LittleFS.usedBytes();
        const size_t free_b = total_b > used_b ? (total_b - used_b) : 0;
        doc["total"] = total_b;
        doc["used"] = used_b;
        doc["free"] = free_b;
        doc["min_free"] = min_free_flash_bytes;
        doc["max_users"] = max_users;
        doc["max_slots"] = max_state_slots;
        JsonArray saved_users = doc["saved_users"].to<JsonArray>();
        collect_saved_users(saved_users);
        String out;
        serializeJson(doc, out);
        request->send(200, "application/json", out);
    });

    web_server.on("/api/user", HTTP_DELETE, [](AsyncWebServerRequest* request) {
        if (!request->hasParam("user")) {
            request->send(400, "application/json", "{\"error\":\"Missing user\"}");
            return;
        }
        const String user = request->getParam("user")->value();
        if (!is_valid_token(user, max_user_len)) {
            request->send(400, "application/json", "{\"error\":\"Invalid user\"}");
            return;
        }
        const String prefix = user + "_";
        size_t removed = 0;
        File dir = LittleFS.open(saves_dir);
        if (dir && dir.isDirectory()) {
            File entry = dir.openNextFile();
            while (entry) {
                String base = extract_base_name(entry.name());
                const bool is_match = !entry.isDirectory() && base.startsWith(prefix) && is_user_save_file(base);
                entry = dir.openNextFile();
                if (is_match) {
                    const String path = String(saves_dir) + "/" + base;
                    if (LittleFS.remove(path)) {
                        ++removed;
                    }
                }
            }
        }
        if (removed > 0) {
            trigger_save_blink();
        }
        request->send(200, "application/json", "{\"ok\":true,\"deleted\":" + String(removed) + "}");
    });

    web_server.on("/api/scores", HTTP_GET, [](AsyncWebServerRequest* request) {
        if (!LittleFS.exists(scores_path)) {
            request->send(200, "application/json", "{}");
            return;
        }
        request->send(LittleFS, scores_path, "application/json");
    });

    web_server.on(
        "/api/scores",
        HTTP_POST,
        [](AsyncWebServerRequest* request) {
            auto* body_buf = static_cast<String*>(request->_tempObject);
            if (body_buf == nullptr) {
                request->send(400, "application/json", "{\"error\":\"Empty body\"}");
                return;
            }
            String raw = *body_buf;
            delete body_buf;
            request->_tempObject = nullptr;

            JsonDocument body;
            if (deserializeJson(body, raw)) {
                request->send(400, "application/json", "{\"error\":\"Invalid JSON\"}");
                return;
            }
            const String game = body["game"] | "";
            const String user = body["user"] | "";
            const String op = body["op"] | "best";
            const bool asc = body["asc"] | false;
            const double val = body["score"] | 0.0;
            String label = body["label"] | "";
            if (label.length() > 28) {
                label = label.substring(0, 28);
            }
            if (!is_valid_token(game, max_game_len) || !is_valid_token(user, max_user_len) || isnan(val) || isinf(val)) {
                request->send(400, "application/json", "{\"error\":\"Invalid score payload\"}");
                return;
            }

            JsonDocument scores_doc;
            load_scores_doc(scores_doc);
            JsonArray arr = scores_doc[game].is<JsonArray>()
                ? scores_doc[game].as<JsonArray>()
                : scores_doc[game].to<JsonArray>();

            score_entry rows[max_leaderboard_entries + 1];
            size_t count = 0;
            int found_idx = -1;
            for (JsonVariant item : arr) {
                if (count >= max_leaderboard_entries) break;
                rows[count].user = item["user"] | "";
                rows[count].score = item["score"] | 0.0;
                rows[count].label = item["label"] | "";
                if (rows[count].user == user) {
                    found_idx = static_cast<int>(count);
                }
                ++count;
            }

            bool updated = false;
            if (op == "inc") {
                const double delta = (val > 0.0) ? val : 1.0;
                if (found_idx >= 0) {
                    rows[found_idx].score += delta;
                    const int wins = static_cast<int>(round(rows[found_idx].score));
                    rows[found_idx].label = String(wins) + (wins == 1 ? " win" : " wins");
                } else {
                    const int wins = static_cast<int>(round(delta));
                    rows[count].user = user;
                    rows[count].score = delta;
                    rows[count].label = String(wins) + (wins == 1 ? " win" : " wins");
                    ++count;
                }
                updated = true;
            } else {
                if (found_idx >= 0) {
                    const bool better = asc ? (val < rows[found_idx].score) : (val > rows[found_idx].score);
                    if (better) {
                        rows[found_idx].score = val;
                        rows[found_idx].label = label;
                        updated = true;
                    }
                } else {
                    rows[count].user = user;
                    rows[count].score = val;
                    rows[count].label = label;
                    ++count;
                    updated = true;
                }
            }

            if (updated) {
                for (size_t i = 0; i < count; ++i) {
                    for (size_t j = i + 1; j < count; ++j) {
                        const bool swap_needed = asc ? (rows[j].score < rows[i].score) : (rows[j].score > rows[i].score);
                        if (swap_needed) {
                            score_entry tmp = rows[i];
                            rows[i] = rows[j];
                            rows[j] = tmp;
                        }
                    }
                }
                if (count > max_leaderboard_entries) {
                    count = max_leaderboard_entries;
                }
                JsonArray next_arr = scores_doc[game].to<JsonArray>();
                for (size_t i = 0; i < count; ++i) {
                    JsonObject obj = next_arr.add<JsonObject>();
                    obj["user"] = rows[i].user;
                    obj["score"] = rows[i].score;
                    if (rows[i].label.length() > 0) {
                        obj["label"] = rows[i].label;
                    }
                }
                if (!save_scores_doc(scores_doc)) {
                    request->send(507, "application/json", "{\"error\":\"Failed to persist scores\"}");
                    return;
                }
            }

            request->send(200, "application/json", updated ? "{\"ok\":true,\"updated\":true}" : "{\"ok\":true,\"updated\":false}");
        },
        nullptr,
        [](AsyncWebServerRequest* request, uint8_t* data, size_t len, size_t index, size_t total) {
            if (total == 0 || total > 512) {
                return;
            }
            auto* body_buf = static_cast<String*>(request->_tempObject);
            if (index == 0) {
                body_buf = new String();
                body_buf->reserve(total);
                request->_tempObject = body_buf;
                request->onDisconnect([request]() {
                    auto* stale = static_cast<String*>(request->_tempObject);
                    if (stale != nullptr) {
                        delete stale;
                        request->_tempObject = nullptr;
                    }
                });
            }
            if (body_buf != nullptr && body_buf->length() + len <= 512) {
                body_buf->concat(reinterpret_cast<const char*>(data), len);
            }
        });

    web_server.on("/api/save", HTTP_GET, [](AsyncWebServerRequest* request) {
        if (!request->hasParam("user") || !request->hasParam("game")) {
            request->send(400, "application/json", "{\"error\":\"Missing user or game\"}");
            return;
        }
        const String user = request->getParam("user")->value();
        const String game = request->getParam("game")->value();
        if (!is_valid_token(user, max_user_len) || !is_valid_token(game, max_game_len)) {
            request->send(400, "application/json", "{\"error\":\"Invalid user or game\"}");
            return;
        }
        const String path = build_save_path(user, game);
        if (!LittleFS.exists(path)) {
            request->send(404, "application/json", "{\"error\":\"Save not found\"}");
            return;
        }
        request->send(LittleFS, path, "application/octet-stream");
    });

    web_server.on(
        "/api/save",
        HTTP_POST,
        finish_stream_upload,
        nullptr,
        [](AsyncWebServerRequest* request, uint8_t* data, size_t len, size_t index, size_t total) {
            if (index == 0) {
                if (!request->hasParam("user") || !request->hasParam("game")) {
                    auto* err_ctx = new save_upload_ctx();
                    err_ctx->failed = true;
                    err_ctx->status_code = 400;
                    err_ctx->error_msg = "Missing user or game";
                    request->_tempObject = err_ctx;
                    return;
                }
                const String user = request->getParam("user")->value();
                const String game = request->getParam("game")->value();
                if (!is_valid_token(user, max_user_len) || !is_valid_token(game, max_game_len)) {
                    auto* err_ctx = new save_upload_ctx();
                    err_ctx->failed = true;
                    err_ctx->status_code = 400;
                    err_ctx->error_msg = "Invalid user or game";
                    request->_tempObject = err_ctx;
                    return;
                }
                begin_stream_upload(request, user, build_save_path(user, game), max_save_bytes, total, true);
            }
            write_stream_chunk(request, data, len, index, total);
        });

    web_server.on("/api/slots", HTTP_GET, [](AsyncWebServerRequest* request) {
        if (!request->hasParam("user")) {
            request->send(400, "application/json", "{\"error\":\"Missing user\"}");
            return;
        }
        const String user = request->getParam("user")->value();
        if (!is_valid_token(user, max_user_len)) {
            request->send(400, "application/json", "{\"error\":\"Invalid user\"}");
            return;
        }
        const String path = build_slots_path(user);
        if (!LittleFS.exists(path)) {
            request->send(200, "application/json", "{}");
            return;
        }
        request->send(LittleFS, path, "application/json");
    });

    web_server.on(
        "/api/slots",
        HTTP_POST,
        finish_stream_upload,
        nullptr,
        [](AsyncWebServerRequest* request, uint8_t* data, size_t len, size_t index, size_t total) {
            if (index == 0) {
                if (!request->hasParam("user")) {
                    auto* err_ctx = new save_upload_ctx();
                    err_ctx->failed = true;
                    err_ctx->status_code = 400;
                    err_ctx->error_msg = "Missing user";
                    request->_tempObject = err_ctx;
                    return;
                }
                const String user = request->getParam("user")->value();
                if (!is_valid_token(user, max_user_len)) {
                    auto* err_ctx = new save_upload_ctx();
                    err_ctx->failed = true;
                    err_ctx->status_code = 400;
                    err_ctx->error_msg = "Invalid user";
                    request->_tempObject = err_ctx;
                    return;
                }
                begin_stream_upload(request, user, build_slots_path(user), max_slots_meta_bytes, total, false);
            }
            write_stream_chunk(request, data, len, index, total);
        });

    web_server.on("/api/state", HTTP_GET, [](AsyncWebServerRequest* request) {
        if (!request->hasParam("user") || !request->hasParam("slot")) {
            request->send(400, "application/json", "{\"error\":\"Missing user or slot\"}");
            return;
        }
        const String user = request->getParam("user")->value();
        const int slot = request->getParam("slot")->value().toInt();
        if (!is_valid_token(user, max_user_len) || slot < 1 || slot > static_cast<int>(max_state_slots)) {
            request->send(400, "application/json", "{\"error\":\"Invalid user or slot\"}");
            return;
        }
        const String path = build_state_path(user, static_cast<uint8_t>(slot));
        if (!LittleFS.exists(path)) {
            request->send(404, "application/json", "{\"error\":\"Save state not found\"}");
            return;
        }
        request->send(LittleFS, path, "application/octet-stream");
    });

    web_server.on("/api/state", HTTP_DELETE, [](AsyncWebServerRequest* request) {
        if (!request->hasParam("user") || !request->hasParam("slot")) {
            request->send(400, "application/json", "{\"error\":\"Missing user or slot\"}");
            return;
        }
        const String user = request->getParam("user")->value();
        const int slot = request->getParam("slot")->value().toInt();
        if (!is_valid_token(user, max_user_len) || slot < 1 || slot > static_cast<int>(max_state_slots)) {
            request->send(400, "application/json", "{\"error\":\"Invalid user or slot\"}");
            return;
        }
        const String path = build_state_path(user, static_cast<uint8_t>(slot));
        if (LittleFS.exists(path)) {
            LittleFS.remove(path);
            trigger_save_blink();
        }
        request->send(200, "application/json", "{\"ok\":true}");
    });

    web_server.on(
        "/api/state",
        HTTP_POST,
        finish_stream_upload,
        nullptr,
        [](AsyncWebServerRequest* request, uint8_t* data, size_t len, size_t index, size_t total) {
            if (index == 0) {
                if (!request->hasParam("user") || !request->hasParam("slot")) {
                    auto* err_ctx = new save_upload_ctx();
                    err_ctx->failed = true;
                    err_ctx->status_code = 400;
                    err_ctx->error_msg = "Missing user or slot";
                    request->_tempObject = err_ctx;
                    return;
                }
                const String user = request->getParam("user")->value();
                const int slot = request->getParam("slot")->value().toInt();
                if (!is_valid_token(user, max_user_len) || slot < 1 || slot > static_cast<int>(max_state_slots)) {
                    auto* err_ctx = new save_upload_ctx();
                    err_ctx->failed = true;
                    err_ctx->status_code = 400;
                    err_ctx->error_msg = "Invalid user or slot";
                    request->_tempObject = err_ctx;
                    return;
                }
                begin_stream_upload(
                    request,
                    user,
                    build_state_path(user, static_cast<uint8_t>(slot)),
                    max_state_bytes,
                    total,
                    false);
            }
            write_stream_chunk(request, data, len, index, total);
        });
}

void setup_static_and_portal_routes() {
    // Suppress OS captive-portal mini-browsers so phones stay calmly connected on Wi-Fi
    web_server.on("/hotspot-detect.html", HTTP_GET, [](AsyncWebServerRequest* request) {
        request->send(200, "text/html", "<HTML><HEAD><TITLE>Success</TITLE></HEAD><BODY>Success</BODY></HTML>");
    });
    web_server.on("/library/test/success.html", HTTP_GET, [](AsyncWebServerRequest* request) {
        request->send(200, "text/html", "<HTML><HEAD><TITLE>Success</TITLE></HEAD><BODY>Success</BODY></HTML>");
    });
    web_server.on("/generate_204", HTTP_GET, [](AsyncWebServerRequest* request) {
        request->send(204);
    });
    web_server.on("/gen_204", HTTP_GET, [](AsyncWebServerRequest* request) {
        request->send(204);
    });
    // Firefox / other captive-portal probes: answer "success" so the phone keeps this Wi-Fi
    web_server.on("/success.txt", HTTP_GET, [](AsyncWebServerRequest* request) {
        request->send(200, "text/plain", "success\n");
    });
    web_server.on("/canonical.html", HTTP_GET, [](AsyncWebServerRequest* request) {
        request->send(200, "text/html", "<html><body>success</body></html>");
    });
    web_server.on("/redirect", HTTP_GET, [](AsyncWebServerRequest* request) {
        request->send(200, "text/plain", "ok");
    });
    web_server.on("/connecttest.txt", HTTP_GET, [](AsyncWebServerRequest* request) {
        request->send(200, "text/plain", "Microsoft Connect Test");
    });
    web_server.on("/ncsi.txt", HTTP_GET, [](AsyncWebServerRequest* request) {
        request->send(200, "text/plain", "Microsoft NCSI");
    });

    web_server.serveStatic("/", LittleFS, "/")
        .setDefaultFile("index.html")
        .setCacheControl("no-cache");

    web_server.onNotFound([](AsyncWebServerRequest* request) {
        if (request->url().startsWith("/api/")) {
            request->send(404, "application/json", "{\"error\":\"Not found\"}");
            return;
        }
        String redirect_url = "http://192.168.4.1/";
        request->redirect(redirect_url);
    });
}

}  // namespace

void setup() {
    pinMode(led_pin, OUTPUT);
    digitalWrite(led_pin, LOW);

    if (!LittleFS.begin(true)) {
        while (true) {
            digitalWrite(led_pin, HIGH);
            delay(100);
            digitalWrite(led_pin, LOW);
            delay(100);
        }
    }

    if (!LittleFS.exists(saves_dir)) {
        LittleFS.mkdir(saves_dir);
    }

    WiFi.mode(WIFI_AP);
    const IPAddress no_gateway(0, 0, 0, 0);
    WiFi.softAPConfig(ap_ip, no_gateway, ap_subnet);

    String ssid = String("Keychain Arcade - ") + ARCADE_OWNER_NAME;
    const char* pass = ARCADE_WIFI_PASS;
    if (pass != nullptr && strlen(pass) >= 8) {
        WiFi.softAP(ssid.c_str(), pass, 1, 0, max_ws_clients);
    } else {
        WiFi.softAP(ssid.c_str(), nullptr, 1, 0, max_ws_clients);
    }
    WiFi.setTxPower(WIFI_POWER_15dBm);
    WiFi.softAPsetHostname(ap_hostname);

    // Disable DHCP Option 3 (Router) and Option 6 (DNS) so iOS/Android treat this
    // as a local-only Wi-Fi accessory (like a GoPro) instead of dropping back to home Wi-Fi.
    esp_netif_t* ap_netif = esp_netif_get_handle_from_ifkey("WIFI_AP_DEF");
    if (ap_netif != nullptr) {
        esp_netif_dhcps_stop(ap_netif);
        esp_netif_ip_info_t ip_info{};
        if (esp_netif_get_ip_info(ap_netif, &ip_info) == ESP_OK) {
            ip_info.gw.addr = 0;
            esp_netif_set_ip_info(ap_netif, &ip_info);
        }
        uint8_t router_offer = 0;
        esp_netif_dhcps_option(
            ap_netif,
            ESP_NETIF_OP_SET,
            ESP_NETIF_ROUTER_SOLICITATION_ADDRESS,
            &router_offer,
            sizeof(router_offer));
        uint8_t dns_offer = 0;
        esp_netif_dhcps_option(
            ap_netif,
            ESP_NETIF_OP_SET,
            ESP_NETIF_DOMAIN_NAME_SERVER,
            &dns_offer,
            sizeof(dns_offer));
        esp_netif_dhcps_start(ap_netif);
    }

    dns_server.setErrorReplyCode(DNSReplyCode::NoError);
    dns_server.start(dns_port, "*", ap_ip);

    if (MDNS.begin(ap_hostname)) {
        MDNS.addService("http", "tcp", http_port);
    }

    ws_server.onEvent(on_ws_event);
    web_server.addHandler(&ws_server);

    setup_api_routes();
    setup_static_and_portal_routes();

    web_server.begin();
    digitalWrite(led_pin, HIGH);
}

void loop() {
    dns_server.processNextRequest();
    ws_server.cleanupClients(max_ws_clients);
    const unsigned long now = millis();
    if (now - last_ws_ping_ms >= 5000UL) {
        last_ws_ping_ms = now;
        ws_server.pingAll();
        purge_dead_ws_slots();
    }
    update_led_state();
    delay(2);
}
