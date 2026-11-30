import { Request, Response } from "express";
import PaymentInterface from "../interfaces/PaymentInterface";
import TransferInterface from "../interfaces/TransferInterface";
import EmailHandlerInterface from "../interfaces/NotificationHandler/EmailHandlerInterface";
import PNHandlerInterface from "../interfaces/NotificationHandler/PNHandlerInterface";
import SMSHandlerInterface from "../interfaces/NotificationHandler/SMSHandlerInterface";
import TransferManager from "../classes/TransferHandler/TransferManager";
import { payService } from "../services";
import { AppError } from "../shared/errors";

/**
 * The controller depends only on abstractions; the concrete classes are chosen
 * where the app is composed (see MainRoutes), which is what DIP/ISP/LSP demo.
 */
export interface HomeDependencies {
    payment: PaymentInterface;
    sms: SMSHandlerInterface;
    email: EmailHandlerInterface;
    push: PNHandlerInterface;
    /** Transfer implementations keyed by the `:platform` route parameter. */
    transfers: Record<string, TransferInterface>;
}

export const createHomeController = ({ payment, sms, email, push, transfers }: HomeDependencies) => ({
    //Task #3 Liskov Substitution
    pay: (req: Request, res: Response) => {
        // Thrown errors reach the global errorHandler (generic 500, detail logged).
        const amount = payService(payment)
        res.json({ "success": true, amount })
    },

    //Task #4 Interface segregation
    sendNotification: (req: Request, res: Response) => {
        const smsSent = sms.handleSMS("SMS message")
        const emailSent = email.handleEmail("Email")
        const pushSent = push.handlePushNotification("Push notification")
        res.json({ "success": true, sent: smsSent && emailSent && pushSent })
    },

    //Task #5 Dependency inversion
    transferMoney: (req: Request, res: Response) => {
        const platform = String(req.params.platform).toLowerCase()
        const service = Object.hasOwn(transfers, platform) ? transfers[platform] : undefined
        if (!service) {
            throw AppError.notFound(`Unknown transfer platform: ${req.params.platform}`)
        }
        new TransferManager(service).transferMoney(req.body?.amount);
        res.json({ success: true, platform })
    },
})
