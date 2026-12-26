package vn.edu.dut.connect.campaign.api;

import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.dut.connect.campaign.application.CampaignAccessPort;
import vn.edu.dut.connect.campaign.domain.CampaignStatus;
import vn.edu.dut.connect.identity.application.IdentityDirectoryPort;
import vn.edu.dut.connect.shared.api.CurrentActor;
import vn.edu.dut.connect.shared.application.ApplicationFailure;

@RestController
@RequestMapping("/api/v1/campaigns/{campaignId}/public-results")
public class CampaignPublicResultsController {

    private final JdbcClient jdbc;
    private final CampaignAccessPort campaigns;
    private final IdentityDirectoryPort identities;

    public CampaignPublicResultsController(
        JdbcClient jdbc,
        CampaignAccessPort campaigns,
        IdentityDirectoryPort identities
    ) {
        this.jdbc = jdbc;
        this.campaigns = campaigns;
        this.identities = identities;
    }

    public record PublicCampaignResultsDto(
        String verifiedDonations,
        long successfulDonationCount,
        String fundraisingGoal,
        long acceptedVolunteerCount,
        long verifiedCompletionCount,
        long completedTaskCount,
        boolean viewerIsParticipant
    ) {}

    @GetMapping
    public PublicCampaignResultsDto getPublicResults(
        @PathVariable UUID campaignId,
        Authentication auth
    ) {
        var snapshot = campaigns.getCampaign(campaignId);
        if (snapshot.status() == CampaignStatus.DRAFT) {
            throw ApplicationFailure.missing("Campaign not found");
        }
        var funding = campaigns.funding(campaignId);

        BigDecimal verifiedDonations = BigDecimal.ZERO;
        long donationCount = 0;
        var donationRow = jdbc
            .sql(
                """
                select coalesce(sum(amount), 0) as total, count(*) as cnt
                from dut_connect.donations
                where campaign_id = :campaignId and status = 'PAID'
                """
            )
            .param("campaignId", campaignId)
            .query((rs, n) ->
                new Object[] { rs.getBigDecimal("total"), rs.getLong("cnt") }
            )
            .single();
        verifiedDonations = (BigDecimal) donationRow[0];
        donationCount = (Long) donationRow[1];

        long acceptedVolunteers = jdbc
            .sql(
                """
                select count(*)
                from dut_connect.volunteer_registrations
                where campaign_id = :campaignId and status = 'ACCEPTED'
                """
            )
            .param("campaignId", campaignId)
            .query(Long.class)
            .single();

        long verifiedCompletions = jdbc
            .sql(
                """
                select count(*)
                from dut_connect.volunteer_completions
                where campaign_id = :campaignId and status = 'VERIFIED'
                """
            )
            .param("campaignId", campaignId)
            .query(Long.class)
            .single();

        long completedTasks = jdbc
            .sql(
                """
                select count(*)
                from dut_connect.volunteer_tasks
                where campaign_id = :campaignId and status in ('DONE', 'VERIFIED')
                """
            )
            .param("campaignId", campaignId)
            .query(Long.class)
            .single();

        boolean viewerIsParticipant = false;
        if (auth != null) {
            try {
                UUID actor = CurrentActor.id(auth);
                boolean isAdmin = identities
                    .findAccount(actor)
                    .map(IdentityDirectoryPort.Account::admin)
                    .orElse(false);
                boolean isManager =
                    isAdmin ||
                    campaigns.isManager(campaignId, actor) ||
                    actor.equals(snapshot.ownerId());
                if (isManager) {
                    viewerIsParticipant = true;
                } else {
                    Boolean participated = jdbc
                        .sql(
                            """
                            select (
                                exists(
                                    select 1 from dut_connect.volunteer_registrations
                                    where campaign_id = :campaignId and user_id = :actor and status = 'ACCEPTED'
                                )
                                or exists(
                                    select 1 from dut_connect.donations
                                    where campaign_id = :campaignId and donor_user_id = :actor and status = 'PAID'
                                )
                            )
                            """
                        )
                        .param("campaignId", campaignId)
                        .param("actor", actor)
                        .query(Boolean.class)
                        .single();
                    viewerIsParticipant = Boolean.TRUE.equals(participated);
                }
            } catch (Exception ignored) {
                viewerIsParticipant = false;
            }
        }

        return new PublicCampaignResultsDto(
            verifiedDonations.toPlainString(),
            donationCount,
            funding.goal() == null ? null : funding.goal().toPlainString(),
            acceptedVolunteers,
            verifiedCompletions,
            completedTasks,
            viewerIsParticipant
        );
    }
}
