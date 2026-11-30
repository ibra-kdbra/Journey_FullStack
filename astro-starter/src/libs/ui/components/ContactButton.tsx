import { type FC } from "react";
import { Mail } from "lucide-react";

type ContactButtonProps = {
    /** Where the button points, e.g. `mailto:you@example.com` or a chat link. */
    href: string;
    label?: string;
};

export const ContactButton: FC<ContactButtonProps> = ({
    href,
    label = "Contact Us",
}) => {
    return (
        <a
            href={href}
            className="fixed bottom-8 right-8 bg-primary text-secondary p-4 rounded-full shadow-lg hover:scale-110 transition-transform"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
        >
            <Mail className="w-6 h-6" />
        </a>
    );
};
