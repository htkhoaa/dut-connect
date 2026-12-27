package vn.edu.dut.connect.donation.application;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;

class PaymentReconciliationSchedulerTest {

    private final PaymentGateways gateways = mock(PaymentGateways.class);
    private final PaymentTransactions transactions = mock(PaymentTransactions.class);
    private final JdbcClient jdbc = mock(JdbcClient.class);
    private final PaymentReconciliationScheduler scheduler =
        new PaymentReconciliationScheduler(gateways, transactions, jdbc);

    private JdbcClient.MappedQuerySpec<String> stubQueryReturning(List<String> orders) {
        var stmt = mock(JdbcClient.StatementSpec.class);
        @SuppressWarnings("unchecked")
        JdbcClient.MappedQuerySpec<String> mapped = mock(JdbcClient.MappedQuerySpec.class);
        when(jdbc.sql(anyString())).thenReturn(stmt);
        when(stmt.param(anyString(), any())).thenReturn(stmt);
        when(stmt.query(String.class)).thenReturn(mapped);
        when(mapped.list()).thenReturn(orders);
        return mapped;
    }

    @Test
    void skipsDatabaseQueryWhenNoPendingPayments() {
        assertFalse(scheduler.hasPendingPayments());
        scheduler.reconcilePendingPayments();
        verifyNoInteractions(jdbc, gateways, transactions);
    }

    @Test
    void startupRecoversAndClearsFlagWhenNoPendingOrdersExist() {
        stubQueryReturning(List.of());
        scheduler.onStartup();
        assertFalse(scheduler.hasPendingPayments());
        verify(jdbc, times(1)).sql(anyString());
    }

    @Test
    void keepsPendingFlagTrueWhenNewPaymentArrivesDuringEmptyQuery() {
        var stmt = mock(JdbcClient.StatementSpec.class);
        @SuppressWarnings("unchecked")
        JdbcClient.MappedQuerySpec<String> mapped = mock(JdbcClient.MappedQuerySpec.class);
        when(jdbc.sql(anyString())).thenReturn(stmt);
        when(stmt.param(anyString(), any())).thenReturn(stmt);
        when(stmt.query(String.class)).thenReturn(mapped);
        when(mapped.list()).thenAnswer(invocation -> {
            // Simulate a concurrent payment creation committing while the DB query is in flight.
            scheduler.markPending();
            return List.of();
        });

        scheduler.markPending();
        scheduler.reconcilePendingPayments();

        assertTrue(scheduler.hasPendingPayments());
    }

    @Test
    void settlesPaidOrdersAndClearsFlagOnNextEmptyCycle() {
        var stmt = mock(JdbcClient.StatementSpec.class);
        @SuppressWarnings("unchecked")
        JdbcClient.MappedQuerySpec<String> mapped = mock(JdbcClient.MappedQuerySpec.class);
        when(jdbc.sql(anyString())).thenReturn(stmt);
        when(stmt.param(anyString(), any())).thenReturn(stmt);
        when(stmt.query(String.class)).thenReturn(mapped);
        when(mapped.list()).thenReturn(List.of("123456"), List.of());

        var payos = mock(PaymentGateway.class);
        var paid = new PaymentGateway.VerifiedResult(
            "payos",
            "123456",
            PaymentGateway.Outcome.PAID,
            new BigDecimal("50000"),
            "REF-1",
            Instant.now(),
            "00"
        );
        when(gateways.get("payos")).thenReturn(payos);
        when(payos.query("123456")).thenReturn(paid);

        scheduler.markPending();
        scheduler.reconcilePendingPayments();
        verify(transactions).settle(paid);
        assertTrue(scheduler.hasPendingPayments());

        scheduler.reconcilePendingPayments();
        assertFalse(scheduler.hasPendingPayments());
    }
}
