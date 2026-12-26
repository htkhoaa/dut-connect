package vn.edu.dut.connect.campaign.application;

import static vn.edu.dut.connect.campaign.application.CampaignContracts.*;

import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.dut.connect.campaign.domain.*;
import vn.edu.dut.connect.identity.application.*;
import vn.edu.dut.connect.shared.application.*;

@Service
public class CampaignCommandService {

    private static final Logger log = LoggerFactory.getLogger(CampaignCommandService.class);
    private final CampaignRepository campaigns;
    private final CampaignAuthorization access;
    private final PlanEligibility eligibility;
    private final CampaignReadService views;

    public CampaignCommandService(
        CampaignRepository campaigns,
        CampaignAuthorization access,
        PlanEligibility eligibility,
        CampaignReadService views
    ) {
        this.campaigns = campaigns;
        this.access = access;
        this.eligibility = eligibility;
        this.views = views;
    }

    @Transactional
    public CampaignDetail edit(UUID id, UUID actor, PatchRequest request) {
        var campaign = campaigns
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Campaign not found"));
        access.manager(id, actor);
        campaign.requireVersion(request.version());
        campaign.requireMutable();
        var content = campaign.content().merge(request.content(), request.clearFields());
        eligibility.category(content, campaign.content().categoryId());
        campaign.edit(content);
        campaigns.save(campaign);
        return views.detail(campaign, actor);
    }

    @Transactional
    public CampaignDetail transition(
        UUID id,
        UUID actor,
        VersionRequest request,
        CampaignStatus next
    ) {
        var campaign = campaigns
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Campaign not found"));
        access.manager(id, actor);
        campaign.requireVersion(request.version());
        campaign.transition(next);
        campaigns.save(campaign);
        log.info("Campaign transitioned actor={} campaign={} status={}", actor, id, next);
        return views.detail(campaign, actor);
    }

    @Transactional
    public CampaignDetail uploadCoverImage(
        UUID id,
        UUID actor,
        byte[] bytes,
        String contentType
    ) {
        var campaign = campaigns
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Campaign not found"));
        access.manager(id, actor);
        campaign.updateCoverImage(bytes, contentType);
        campaigns.save(campaign);
        return views.detail(campaign, actor);
    }

    @Transactional
    public CampaignDetail clearCoverImage(UUID id, UUID actor) {
        var campaign = campaigns
            .lock(id)
            .orElseThrow(() -> ApplicationFailure.missing("Campaign not found"));
        access.manager(id, actor);
        campaign.clearCoverImage();
        campaigns.save(campaign);
        return views.detail(campaign, actor);
    }

    @Transactional(readOnly = true)
    public Campaign loadCampaignForCover(UUID id, UUID actor) {
        var campaign = campaigns
            .find(id)
            .orElseThrow(() -> ApplicationFailure.missing("Campaign not found"));
        if (
            campaign.status() == CampaignStatus.DRAFT &&
            (actor == null ||
                (!access.active(actor).admin() && campaigns.role(campaign.id(), actor).isEmpty()))
        ) {
            throw ApplicationFailure.missing("Campaign not found");
        }
        return campaign;
    }
}
