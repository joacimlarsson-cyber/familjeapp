/** Ber servern skicka notiser om något man just sparat. Fel ignoreras – notiser är en bonus. */
export function notify(type: "chat" | "money" | "shopping" | "project", id: string) {
  void fetch("/api/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, id }),
  }).catch(() => {});
}
