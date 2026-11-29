package de.nordwerk.gateway;

import javax.servlet.http.HttpServletRequest;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

public class DeviceRegistrationController {
    private static final Logger log = LogManager.getLogger(DeviceRegistrationController.class);

    public String register(HttpServletRequest request) {
        String raw = request.getHeader("X-Device-Name");
        String name = DeviceNames.normalize(raw);
        log.info("Registering device {}", name);
        return "OK";
    }
}