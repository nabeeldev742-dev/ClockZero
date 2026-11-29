package de.nordwerk.gateway;

public final class DeviceNames {
    private DeviceNames() {}

    /** Trims surrounding whitespace from a device name. */
    public static String normalize(String raw) {
        if (raw == null) {
            return "unknown";
        }
        return raw.trim();
    }
}