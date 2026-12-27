package vn.edu.dut.connect.campaign.application;

import java.util.*;
import vn.edu.dut.connect.campaign.domain.*;
import vn.edu.dut.connect.shared.application.BinaryMedia;
import vn.edu.dut.connect.shared.application.PageResult;

public interface ProposalRepository {
    record MediaFlags(boolean hasCoverImage, boolean hasDonationQr) {
        public static final MediaFlags NONE = new MediaFlags(false, false);
    }

    Optional<Proposal> find(UUID id);
    Optional<Proposal> lock(UUID id);
    Proposal save(Proposal proposal);
    PageResult<Proposal> list(CampaignQuery query, UUID proposer, ProposalStatus status);
    MediaFlags mediaFlags(UUID proposalId);
    Optional<BinaryMedia> findDonationQr(UUID proposalId);
    void saveDonationQr(UUID proposalId, byte[] data, String contentType);
    void clearDonationQr(UUID proposalId);
    Optional<BinaryMedia> findCoverImage(UUID proposalId);
    void saveCoverImage(UUID proposalId, byte[] data, String contentType);
    void clearCoverImage(UUID proposalId);
}
