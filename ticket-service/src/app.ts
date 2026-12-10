import express from "express";
import ticketsRouter from "./routes/TicketsRoutes.js";
import commentsRouter from "./routes/CommentRoutes.js";
import {errorHandler, notFoundHandler} from "./middlewares/errorHandler.js";
import cookieParser from "cookie-parser";


export const app = express()

app.use(express.json())
app.use(cookieParser())
app.use(ticketsRouter)
app.use(commentsRouter)
app.use(notFoundHandler)
app.use(errorHandler)

