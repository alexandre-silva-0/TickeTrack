import 'dotenv/config'
import express from 'express'
import cookieParser from 'cookie-parser'

//routes
import ticketRouter from './routes/TicketsRoutes.js'
import commentRouter from './routes/CommentRoutes.js'

//config
import {connectRabbitMQ, consumeMessage} from './config/rabbitmq.js'
import database from './config/database.js'

//repository
import {registerNewUser} from './repositories/UserRepository.js'

const app = express()

app.use(express.json())
app.use(cookieParser())

//routes
app.use(ticketRouter)
app.use(commentRouter)

const startServer = async () => {
    try {
        await connectRabbitMQ()
        consumeMessage('user_created', async (data) => {
            console.log(data)
            await registerNewUser(data)
        })

        await database
            .sync()
        // .sync({ force: true })

        app.listen(process.env.PORT)
        console.log("Listening on port", process.env.PORT)
    } catch (error) {
        console.error(error)
        process.exit(1)
    }
}

startServer()