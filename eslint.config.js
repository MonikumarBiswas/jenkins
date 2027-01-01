const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
    js.configs.recommended,

    // Node.js application files
    {
        files: [
            "server.js",
            "app.js",
            "math.js",
            "src/**/*.js"
        ],
        languageOptions: {
            globals: globals.node
        }
    },

    // Jest test files
    {
        files: ["tests/**/*.js"],
        languageOptions: {
            globals: {
                ...globals.node,
                ...globals.jest
            }
        }
    }
];