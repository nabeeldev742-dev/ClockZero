package de.nordwerk.servicetool;

import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

public class JobLogger {
    private static final Logger log = LogManager.getLogger(JobLogger.class);

    public void logJob(String technicianInput) {
        log.info("Job note: {}", technicianInput);
    }
}