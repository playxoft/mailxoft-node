/** The hosted Mailxoft. Self-hosters pass `baseUrl` or set MAILXOFT_API_URL. */
export declare const DEFAULT_BASE_URL = "https://mail.playxoft.com";
export declare const API_KEY_ENV = "MAILXOFT_API_KEY";
export declare const API_URL_ENV = "MAILXOFT_API_URL";
/** The parts of a runtime's globals that can hold environment variables. */
export type EnvRuntime = {
    process?: {
        env?: Record<string, string | undefined>;
    };
    Deno?: {
        env?: {
            get(name: string): string | undefined;
        };
    };
};
/**
 * An environment variable, or undefined when it is empty or the runtime has no
 * environment to read (browsers, Workers without `nodejs_compat`).
 */
export declare function readEnv(name: string, runtime?: EnvRuntime): string | undefined;
/** The given key, else MAILXOFT_API_KEY. Throws a clear error when it is missing or looks wrong. */
export declare function resolveApiKey(given: string | undefined, runtime?: EnvRuntime): string;
/**
 * The given base URL, else MAILXOFT_API_URL, else the hosted Mailxoft. Accepts
 * "https://host", "https://host/" and "https://host/v1"; returns "https://host".
 * http:// only for localhost, 127.0.0.1 and [::1].
 */
export declare function resolveBaseUrl(given: string | undefined, runtime?: EnvRuntime): string;
