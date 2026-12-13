Import("env")
import time
import serial
from serial.tools import list_ports

ESP_VID = 0x303A
ROM_BOOT_PID = 0x0002


def find_esp_ports():
    rom_port = None
    app_port = None
    for p in list_ports.comports():
        dev = p.device or ""
        # Prefer /dev/cu.* on macOS so open() never blocks on carrier detect
        if dev.startswith("/dev/tty."):
            dev = "/dev/cu." + dev[len("/dev/tty."):]
        if p.vid == ESP_VID:
            if p.pid == ROM_BOOT_PID:
                rom_port = dev
            else:
                app_port = dev
    return rom_port, app_port


def trigger_1200bps_bootloader(port_name):
    print(f"[s2_auto_upload] Triggering 1200-bps USB CDC bootloader reset on {port_name}...")
    try:
        s = serial.Serial(port_name, baudrate=9600, timeout=0.2, write_timeout=0.2)
        time.sleep(0.05)
        s.baudrate = 1200
        s.dtr = False
        s.rts = False
        time.sleep(0.12)
        s.close()
    except Exception as exc:
        # Device often disconnects mid-call as soon as TinyUSB reboots into ROM download mode
        print(f"[s2_auto_upload] Touch transition: {exc}")


def prepare_s2_upload(source, target, env):
    rom_port, app_port = find_esp_ports()

    if rom_port:
        print(f"[s2_auto_upload] ESP32-S2 already in ROM download mode on {rom_port}")
        env.Replace(UPLOAD_PORT=rom_port)
        return

    if app_port:
        trigger_1200bps_bootloader(app_port)
        deadline = time.time() + 8.0
        while time.time() < deadline:
            time.sleep(0.25)
            rom_port, next_app = find_esp_ports()
            if rom_port:
                time.sleep(0.4)
                print(f"[s2_auto_upload] Bootloader ready on {rom_port}")
                env.Replace(UPLOAD_PORT=rom_port)
                return
        if app_port:
            env.Replace(UPLOAD_PORT=app_port)
        return

    print("[s2_auto_upload] Waiting for an ESP32-S2 USB port (VID 0x303A)...")
    deadline = time.time() + 8.0
    while time.time() < deadline:
        rom_port, app_port = find_esp_ports()
        if rom_port:
            env.Replace(UPLOAD_PORT=rom_port)
            return
        if app_port:
            trigger_1200bps_bootloader(app_port)
        time.sleep(0.3)


env.AddPreAction("upload", prepare_s2_upload)
env.AddPreAction("uploadfs", prepare_s2_upload)
