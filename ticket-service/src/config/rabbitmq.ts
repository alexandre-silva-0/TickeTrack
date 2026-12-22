import amqp from 'amqplib'

let channel: amqp.Channel

const DLX = 'ticketrack.dlx'

export const connectRabbitMQ = async (): Promise<void> => {
    const amqpServer = process.env.RABBITMQ_URL
    if (!amqpServer) throw new Error("URL do RabbitMQ não está definida no .env")

    const connection = await amqp.connect(amqpServer)
    channel = await connection.createChannel()

    console.log('RabbitMQ conectado com sucesso!')
}

export const consumeMessage = async (queueName: string, callback: (data: any) => Promise<void>): Promise<void> => {
    const dlq = `${queueName}.dlq`

    //estrutura das mensagens com falha
    await channel.assertExchange(DLX, 'direct', {durable: true})
    await channel.assertQueue(dlq, {durable: true})
    await channel.bindQueue(dlq, DLX, queueName)

    //fila principal
    await channel.assertQueue(queueName, {durable: true})
    await channel.prefetch(1)

    //consumo
    await channel.consume(queueName, async (msg) => {
        if (msg === null) return

        try {
            const data = JSON.parse(msg.content.toString())
            await callback(data)
            channel.ack(msg)
        } catch (error) {
            console.error(`Falha ao processar mensagem de ${queueName}:`, error instanceof Error ? error.message : error)
            channel.nack(msg, false, false)
        }
    })

    console.log(`Aguardando eventos na fila ${queueName}`)
}