import { alertBoxStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";

/** One alert holding every message, above an action; nothing when empty. */
export default function AlertMessages({
  messages,
}: {
  messages: readonly string[];
}) {
  return messages.length > 0 ? (
    <div role="alert" style={{ ...alertBoxStyle, marginBottom: spacing.sm }}>
      {messages.map((message) => (
        <p key={message} style={{ margin: 0 }}>
          {message}
        </p>
      ))}
    </div>
  ) : null;
}
