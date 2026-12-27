package vn.edu.dut.connect.campaign.infrastructure.persistence;

import jakarta.persistence.EntityManager;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.edu.dut.connect.campaign.application.*;
import vn.edu.dut.connect.campaign.domain.*;
import vn.edu.dut.connect.shared.application.BinaryMedia;
import vn.edu.dut.connect.shared.application.PageResult;
import vn.edu.dut.connect.shared.infrastructure.catalog.DemoCatalogVisibility;

@Repository
public class ProposalPersistence implements ProposalRepository {

    private final JpaProposalRepository proposals;
    private final EntityManager em;
    private final JdbcClient jdbc;
    private final DemoCatalogVisibility catalog;

    public ProposalPersistence(
        JpaProposalRepository proposals,
        EntityManager em,
        JdbcClient jdbc,
        DemoCatalogVisibility catalog
    ) {
        this.proposals = proposals;
        this.em = em;
        this.jdbc = jdbc;
        this.catalog = catalog;
    }

    public Optional<Proposal> find(UUID id) {
        return proposals.findById(id);
    }

    public Optional<Proposal> lock(UUID id) {
        return proposals.lockById(id);
    }

    public Proposal save(Proposal p) {
        return proposals.saveAndFlush(p);
    }

    public MediaFlags mediaFlags(UUID proposalId) {
        return jdbc
            .sql(
                """
                select (cover_image_data is not null and octet_length(cover_image_data) > 0) as has_cover,
                       (donation_qr_data is not null and octet_length(donation_qr_data) > 0) as has_qr
                from dut_connect.proposals
                where id = :id
                """
            )
            .param("id", proposalId)
            .query((rs, row) -> new MediaFlags(rs.getBoolean("has_cover"), rs.getBoolean("has_qr")))
            .optional()
            .orElse(MediaFlags.NONE);
    }

    public Optional<BinaryMedia> findDonationQr(UUID proposalId) {
        return findBinary(proposalId, "donation_qr_data", "donation_qr_content_type");
    }

    public void saveDonationQr(UUID proposalId, byte[] data, String contentType) {
        jdbc.sql(
            "update dut_connect.proposals set donation_qr_data=:data, donation_qr_content_type=:ct where id=:id"
        )
            .param("data", data)
            .param("ct", contentType)
            .param("id", proposalId)
            .update();
    }

    public void clearDonationQr(UUID proposalId) {
        jdbc.sql(
            "update dut_connect.proposals set donation_qr_data=null, donation_qr_content_type=null where id=:id"
        )
            .param("id", proposalId)
            .update();
    }

    public Optional<BinaryMedia> findCoverImage(UUID proposalId) {
        return findBinary(proposalId, "cover_image_data", "cover_image_content_type");
    }

    public void saveCoverImage(UUID proposalId, byte[] data, String contentType) {
        jdbc.sql(
            "update dut_connect.proposals set cover_image_data=:data, cover_image_content_type=:ct where id=:id"
        )
            .param("data", data)
            .param("ct", contentType)
            .param("id", proposalId)
            .update();
    }

    public void clearCoverImage(UUID proposalId) {
        jdbc.sql(
            "update dut_connect.proposals set cover_image_data=null, cover_image_content_type=null where id=:id"
        )
            .param("id", proposalId)
            .update();
    }

    private Optional<BinaryMedia> findBinary(UUID proposalId, String dataCol, String ctCol) {
        return jdbc
            .sql("select " + dataCol + ", " + ctCol + " from dut_connect.proposals where id=:id")
            .param("id", proposalId)
            .query((rs, row) -> new BinaryMedia(rs.getBytes(1), rs.getString(2)))
            .optional()
            .filter(media -> !media.isEmpty());
    }

    public PageResult<Proposal> list(CampaignQuery query, UUID proposer, ProposalStatus status) {
        String where = " from Proposal p where lower(p.content.title) like :q escape '!'";
        Map<String, Object> args = new HashMap<>();
        args.put(
            "q",
            "%" +
                query
                    .q()
                    .toLowerCase(Locale.ROOT)
                    .replace("!", "!!")
                    .replace("%", "!%")
                    .replace("_", "!_") +
                "%"
        );
        if (!catalog.proposals().isEmpty()) {
            where += " and p.id not in (:hidden)";
            args.put("hidden", catalog.proposals());
        }
        if (proposer != null) {
            where += " and p.proposerUserId=:proposer";
            args.put("proposer", proposer);
        }
        if (status != null) {
            where += " and p.status=:status";
            args.put("status", status);
        } else if (proposer == null) {
            where += " and p.status != vn.edu.dut.connect.campaign.domain.ProposalStatus.DRAFT";
        }
        var count = em.createQuery("select count(p)" + where, Long.class);
        var select = em.createQuery(
            "select p" + where + " order by p.createdAt desc,p.id",
            Proposal.class
        );
        args.forEach((key, value) -> {
            count.setParameter(key, value);
            select.setParameter(key, value);
        });
        long total = count.getSingleResult();
        long offset = (long) query.page() * query.size();
        var items =
            offset > Integer.MAX_VALUE
                ? List.<Proposal>of()
                : select
                      .setFirstResult((int) offset)
                      .setMaxResults(query.size())
                      .getResultList();
        int pages = (int) Math.min(Integer.MAX_VALUE, (total + query.size() - 1) / query.size());
        return new PageResult<>(
            items,
            query.page(),
            query.size(),
            total,
            pages,
            query.page() + 1L < pages,
            query.page() > 0
        );
    }
}
