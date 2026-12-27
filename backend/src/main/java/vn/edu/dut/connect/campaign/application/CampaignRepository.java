package vn.edu.dut.connect.campaign.application;

import static vn.edu.dut.connect.campaign.application.CampaignContracts.*;

import java.util.*;
import vn.edu.dut.connect.campaign.domain.*;
import vn.edu.dut.connect.shared.application.BinaryMedia;
import vn.edu.dut.connect.shared.application.PageResult;

public interface CampaignRepository {
    enum Visibility {
        PUBLIC,
        ALL,
    }

    record MediaFlags(boolean hasCoverImage, boolean hasDonationQr, boolean hasPayoutReceipt) {
        public static final MediaFlags NONE = new MediaFlags(false, false, false);
    }

    Optional<Campaign> find(UUID id);
    List<Campaign> findAll(Set<UUID> ids);
    Optional<Campaign> bySlug(String slug);
    Optional<Campaign> byProposal(UUID proposalId);
    Optional<UUID> idByProposal(UUID proposalId);
    Optional<Campaign> lock(UUID id);
    Campaign save(Campaign campaign);
    PageResult<Campaign> list(CampaignQuery query, UUID manager, Visibility visibility);
    Map<UUID, MediaFlags> mediaFlags(Set<UUID> campaignIds);
    Optional<BinaryMedia> findCoverImage(UUID campaignId);
    void saveCoverImage(UUID campaignId, byte[] data, String contentType);
    void clearCoverImage(UUID campaignId);
    Optional<BinaryMedia> findDonationQr(UUID campaignId);
    void saveDonationQr(UUID campaignId, byte[] data, String contentType);
    Optional<BinaryMedia> findPayoutReceipt(UUID campaignId);
    void savePayoutReceipt(UUID campaignId, byte[] data, String contentType);
    void copyProposalMediaToCampaign(UUID proposalId, UUID campaignId);
    Set<UUID> managedCampaigns(Set<UUID> ids, UUID userId);
    List<UUID> managers(UUID campaignId);

    default List<UUID> acceptedVolunteerIds(UUID campaignId) {
        return List.of();
    }
    Optional<ManagerRole> role(UUID campaignId, UUID userId);
    void addManager(UUID campaignId, UUID userId, ManagerRole role);
    List<Requirement> skills(UUID campaignId);
    void replaceSkills(UUID campaignId, List<Requirement> items);
    void lockSlug(String slug);
    boolean slugExists(String slug);
}
