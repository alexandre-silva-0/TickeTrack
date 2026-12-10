import {Request, Response, NextFunction} from 'express'
import {AppError} from "../errors/AppError.js";
import {sendError} from "../utils/responses.js";

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
    if (res.headersSent) {
        next(err)
        return
    }

    if (err instanceof AppError) {
        sendError(res, err.statusCode, err.message, err.details)
        return
    }

    if (err instanceof SyntaxError && 'body' in err) {
        sendError(res, 400, "JSON inválido no corpo da requisição.")
        return
    }

    console.error(err)
    sendError(res, 500, 'Erro interno do servidor')
}

export function notFoundHandler(req: Request, _res: Response) {
    throw new AppError(`Rota ${req.method} ${req.originalUrl} não encontrada.`, 404)
}