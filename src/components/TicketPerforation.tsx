/**
 * Picote de bilhete: linha pontilhada com dois recortes nas bordas do cartão.
 * O cartão precisa de `relative` e NÃO pode ter `overflow-hidden`. `className`
 * recebe a margem negativa igual ao padding lateral do cartão.
 */
export function TicketPerforation({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`ticket-perf ${className}`}>
      <span className="ticket-notch ticket-notch-left" />
      <span className="ticket-notch ticket-notch-right" />
    </div>
  );
}
