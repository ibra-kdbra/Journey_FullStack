import { Router } from "express";
import { CardPayment, PayPalTransfer, StripeTransfer } from "../classes";
import { EmailHandler, PNHandler, SMSHandler } from "../classes/NotificationHandler";
import { createHomeController, HomeDependencies } from "../controllers/HomeController";

/** The concrete implementations the demo endpoints run with. */
export const defaultHomeDependencies = (): HomeDependencies => ({
    payment: new CardPayment(20),
    sms: new SMSHandler(),
    email: new EmailHandler(),
    push: new PNHandler(),
    transfers: { paypal: new PayPalTransfer(), stripe: new StripeTransfer() },
})

const createMainRoutes = (deps: HomeDependencies = defaultHomeDependencies()) => {
    const home = createHomeController(deps)
    const MainRoutes = Router()

    MainRoutes.post('/pay', home.pay)
    MainRoutes.post('/notification/send', home.sendNotification)
    MainRoutes.post('/transfer/:platform', home.transferMoney)

    return MainRoutes
}

export default createMainRoutes
