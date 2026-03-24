function getPomadoroHostInfo() {
    try {
        if (app && app.name) {
            return app.name + " " + app.version;
        }
    } catch (error) {}

    return "Premiere Pro 2023";
}

function notifyPomadoro(message) {
    try {
        if (app && app.setSDKEventMessage) {
            app.setSDKEventMessage("[Pomadoro] " + message, "info");
        }
    } catch (error) {}

    return message;
}
