export class AppError extends Error {
    statusCode;
    code;
    constructor(statusCode, code, message) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
    }
}
export function errorHandler(err, _req, res, _next) {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({ code: err.code, message: err.message });
        return;
    }
    console.error("[API ERROR]", err);
    res.status(500).json({ code: "INTERNAL_ERROR", message: "An unexpected server error occurred." });
}
