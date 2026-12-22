import 'dotenv/config'
import {app} from "./app.js";

//config
import {connectRabbitMQ, consumeMessage} from './config/rabbitmq.js'
import database from './config/database.js'

//repository
import {registerNewUser} from './repositories/UserRepository.js'

const startServer = async () => {
    try {
        await connectRabbitMQ()

        await database
            .sync()

        await consumeMessage('user_created', registerNewUser)


        app.listen(process.env.PORT)
        console.log("Listening on port", process.env.PORT)
    } catch (error) {
        console.error(error)
        process.exit(1)
    }
}

startServer()