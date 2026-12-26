package vn.edu.dut.connect.donation.application;

import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import vn.edu.dut.connect.donation.domain.*;

public final class DonationContracts {

    private DonationContracts() {}

    public record CreateRequest(@NotNull BigDecimal amount, Boolean anonymous) {
        public CreateRequest(BigDecimal amount) {
            this(amount, false);
        }
    }

    public record PaymentDto(
        UUID id,
        UUID donationId,
        String amount,
        String provider,
        PaymentStatus status,
        String checkoutUrl,
        String providerOrderId,
        String providerTransactionId,
        String failureReason,
        Instant expiresAt,
        Instant paidAt,
        Long version
    ) {}

    public record DonationDto(
        UUID id,
        UUID campaignId,
        String campaignTitle,
        String campaignSlug,
        String amount,
        boolean anonymous,
        DonationStatus status,
        Instant createdAt,
        Instant updatedAt,
        Long version,
        List<PaymentDto> payments
    ) {}

    public record CreationDto(
        UUID donationId,
        UUID paymentTransactionId,
        DonationStatus status,
        String checkoutUrl,
        String message,
        String orderCode,
        String qrCodeUrl,
        String accountNumber,
        String accountName,
        String bankName
    ) {
        public CreationDto(
            UUID donationId,
            UUID paymentTransactionId,
            DonationStatus status,
            String checkoutUrl,
            String message
        ) {
            this(
                donationId,
                paymentTransactionId,
                status,
                checkoutUrl,
                message,
                null,
                null,
                null,
                null,
                null
            );
        }

        public CreationDto(
            UUID donationId,
            UUID paymentTransactionId,
            DonationStatus status,
            String checkoutUrl,
            String message,
            String orderCode,
            String qrCodeUrl
        ) {
            this(
                donationId,
                paymentTransactionId,
                status,
                checkoutUrl,
                message,
                orderCode,
                qrCodeUrl,
                null,
                null,
                null
            );
        }
    }

    public record SettingsDto(
        String provider,
        String minimumVnd,
        String maximumVnd,
        boolean available
    ) {}
}
