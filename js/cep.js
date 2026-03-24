(function (global) {
    "use strict";

    function CEPBridge() {}

    CEPBridge.prototype.evalScript = function (script, callback) {
        if (global.__adobe_cep__ && typeof global.__adobe_cep__.evalScript === "function") {
            global.__adobe_cep__.evalScript(script, callback || function () {});
            return;
        }

        if (typeof callback === "function") {
            callback("");
        }
    };

    global.CEPBridge = CEPBridge;
}(this));
