package vn.edu.dut.connect.donation.application;

import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class PaymentReconciliationScheduler {

    private static final Logger log = LoggerFactory.getLogger(PaymentReconciliationScheduler.class);
    private static final int PAGE_SIZE = 10;

    private final PaymentGateways gateways;
    private final PaymentTransactions transactions;
    private final JdbcClient jdbc;
    private final Object pendingLock = new Object();
    private final AtomicBoolean running = new AtomicBoolean(false);
    private volatile boolean hasPending = false;
    private long generation = 0L;
    private int nextPage = 0;

    public PaymentReconciliationScheduler(
        PaymentGateways gateways,
        PaymentTransactions transactions,
        JdbcClient jdbc
    ) {
        this.gateways = gateways;
        this.transactions = transactions;
        this.jdbc = jdbc;
    }

    /** Wakes the reconciliation loop after a PayOS payment enters PENDING/UNKNOWN state. */
    public void markPending() {
        synchronized (pendingLock) {
            generation++;
            hasPending = true;
        }
    }

    public boolean hasPendingPayments() {
        return hasPending;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onStartup() {
        log.info("Running initial PayOS payment reconciliation on startup...");
        markPending();
        reconcilePendingPayments();
    }

    @Scheduled(fixedDelay = 60000)
    public void reconcilePendingPayments() {
        long observedGeneration = snapshotGenerationIfPending();
        if (observedGeneration < 0) {
            return;
        }
        if (!running.compareAndSet(false, true)) {
            return;
        }
        try {
            int currentPage = nextPage;
            long offset = currentPage * (long) PAGE_SIZE;
            List<String> pendingOrders = jdbc
                .sql(
                    """
                        select provider_order_id from dut_connect.payment_transactions
                        where provider = 'payos' and status in ('CREATED', 'PROVIDER_PENDING')
                        and created_at > now() - interval '24 hours'
                        order by created_at, id limit :limit offset :offset
                    """
                )
                .param("limit", PAGE_SIZE)
                .param("offset", offset)
                .query(String.class)
                .list();

            if (pendingOrders.isEmpty()) {
                nextPage = 0;
                if (offset == 0) {
                    clearIfUnchanged(observedGeneration);
                }
                return;
            }
            nextPage = pendingOrders.size() < PAGE_SIZE ? 0 : currentPage + 1;

            var payos = gateways.get("payos");
            for (String orderId : pendingOrders) {
                try {
                    var result = payos.query(orderId);
                    if (result.outcome() == PaymentGateway.Outcome.PAID) {
                        log.info("Auto-reconciled PayOS payment orderId={} outcome=PAID", orderId);
                        transactions.settle(result);
                    } else if (result.outcome() == PaymentGateway.Outcome.CANCELLED) {
                        log.info(
                            "Auto-reconciled PayOS payment orderId={} outcome=CANCELLED",
                            orderId
                        );
                        transactions.settle(result);
                    }
                } catch (Exception e) {
                    log.debug(
                        "Auto-reconcile check failed for orderId={}: {}",
                        orderId,
                        e.getMessage()
                    );
                }
            }
        } catch (Exception e) {
            log.debug("Payment reconciliation job error: {}", e.getMessage());
        } finally {
            running.set(false);
        }
    }

    private long snapshotGenerationIfPending() {
        synchronized (pendingLock) {
            return hasPending ? generation : -1L;
        }
    }

    private void clearIfUnchanged(long observedGeneration) {
        synchronized (pendingLock) {
            if (generation == observedGeneration) {
                hasPending = false;
            }
        }
    }
}
