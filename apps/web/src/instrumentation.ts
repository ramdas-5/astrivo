/**
 * Next.js runs this once when the server boots. Pre-open the database pool so
 * the first navigation does not pay remote connection setup latency.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.NEXT_PHASE === 'phase-production-build') return;
  try {
    const { warmPool } = await import('@astrivo/database');
    void warmPool(6).catch(() => {
      // The database may be intentionally absent; requests report outages.
    });
  } catch {
    // Never block server startup on optional warm-up.
  }
}
