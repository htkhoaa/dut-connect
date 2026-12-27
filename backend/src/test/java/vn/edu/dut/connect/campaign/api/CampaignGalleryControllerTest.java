package vn.edu.dut.connect.campaign.api;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Optional;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.TestingAuthenticationToken;
import vn.edu.dut.connect.campaign.application.*;
import vn.edu.dut.connect.campaign.domain.*;
import vn.edu.dut.connect.campaign.infrastructure.persistence.CampaignGalleryRepository;
import vn.edu.dut.connect.finance.api.ExpenseReceiptController;
import vn.edu.dut.connect.finance.application.ExpenseReceiptService;
import vn.edu.dut.connect.identity.application.IdentityDirectoryPort;
import vn.edu.dut.connect.shared.application.ApplicationFailure;

class CampaignGalleryControllerTest {

    private final CampaignGalleryRepository repository = mock(CampaignGalleryRepository.class);
    private final CampaignAccessPort campaigns = mock(CampaignAccessPort.class);
    private final ProposalRepository proposals = mock(ProposalRepository.class);
    private final CampaignAuthorization access = mock(CampaignAuthorization.class);
    private final CampaignGalleryController controller = new CampaignGalleryController(
        repository,
        campaigns,
        proposals,
        access
    );

    private static CampaignAccessPort.Snapshot snapshot(UUID id, CampaignStatus status) {
        return new CampaignAccessPort.Snapshot(
            id,
            status,
            ContributionMode.HYBRID,
            null,
            null,
            null,
            null,
            null,
            "Campaign",
            "campaign",
            UUID.randomUUID()
        );
    }

    private static MockMultipartFile pngFile() throws IOException {
        var img = new BufferedImage(4, 4, BufferedImage.TYPE_INT_RGB);
        var out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return new MockMultipartFile("file", "photo.png", "image/png", out.toByteArray());
    }

    private static MockMultipartFile mp4File() {
        byte[] header = new byte[] { 0, 0, 0, 24, 'f', 't', 'y', 'p', 'i', 's', 'o', 'm', 0, 0 };
        return new MockMultipartFile("file", "clip.mp4", "video/mp4", header);
    }

    @Test
    void rejectsUploadWhenGalleryReaches15Items() throws IOException {
        UUID campaignId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        var auth = new TestingAuthenticationToken(actorId.toString(), null);
        when(campaigns.getCampaign(campaignId)).thenReturn(snapshot(campaignId, CampaignStatus.ACTIVE));
        when(repository.countByCampaignId(campaignId)).thenReturn(15L);

        var ex = assertThrows(
            ApplicationFailure.class,
            () -> controller.upload(campaignId, auth, pngFile(), null, 0)
        );
        assertEquals(400, ex.status());
        assertEquals("VALIDATION_ERROR", ex.code());
    }

    @Test
    void rejectsThirdVideoWhileUnderTotalLimit() {
        UUID campaignId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        var auth = new TestingAuthenticationToken(actorId.toString(), null);
        when(campaigns.getCampaign(campaignId)).thenReturn(snapshot(campaignId, CampaignStatus.ACTIVE));
        when(repository.countByCampaignId(campaignId)).thenReturn(4L);
        when(repository.countVideosByCampaignId(campaignId)).thenReturn(2L);

        var ex = assertThrows(
            ApplicationFailure.class,
            () -> controller.upload(campaignId, auth, mp4File(), null, 0)
        );
        assertEquals(400, ex.status());
        assertEquals("VALIDATION_ERROR", ex.code());
    }

    @Test
    void blocksUploadAndDeleteOnCancelledCampaign() {
        UUID campaignId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        var auth = new TestingAuthenticationToken(actorId.toString(), null);
        when(campaigns.getCampaign(campaignId)).thenReturn(
            snapshot(campaignId, CampaignStatus.CANCELLED)
        );

        var uploadEx = assertThrows(
            ApplicationFailure.class,
            () -> controller.upload(campaignId, auth, pngFile(), null, 0)
        );
        assertEquals(409, uploadEx.status());

        var image = new CampaignGalleryImage(
            campaignId,
            new byte[] { 1, 2, 3 },
            "image/png",
            "",
            0,
            actorId
        );
        when(repository.findById(image.getId())).thenReturn(Optional.of(image));

        var deleteEx = assertThrows(
            ApplicationFailure.class,
            () -> controller.delete(image.getId(), auth)
        );
        assertEquals(409, deleteEx.status());
        verify(repository, never()).delete(any());
    }

    @Test
    void blocksDeleteOnApprovedOrCancelledProposalGallery() {
        UUID proposalId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        var auth = new TestingAuthenticationToken(actorId.toString(), null);

        var approvedProposal = mock(Proposal.class);
        when(approvedProposal.proposerId()).thenReturn(actorId);
        when(approvedProposal.status()).thenReturn(ProposalStatus.APPROVED);

        var image = new CampaignGalleryImage(
            null,
            proposalId,
            new byte[] { 1, 2, 3 },
            "image/png",
            "",
            0,
            actorId
        );
        when(repository.findById(image.getId())).thenReturn(Optional.of(image));
        when(proposals.find(proposalId)).thenReturn(Optional.of(approvedProposal));

        var ex = assertThrows(
            ApplicationFailure.class,
            () -> controller.delete(image.getId(), auth)
        );
        assertEquals(409, ex.status());
        verify(repository, never()).delete(any());
    }

    @Test
    void splitsCacheControlBetweenPublicAndPrivateMedia() {
        UUID activeCampaignId = UUID.randomUUID();
        UUID draftCampaignId = UUID.randomUUID();
        UUID proposalId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();
        var adminAuth = new TestingAuthenticationToken(adminId.toString(), null);
        when(access.active(adminId)).thenReturn(
            new IdentityDirectoryPort.Account(
                adminId,
                "ADMIN001",
                "admin@dut.udn.vn",
                "Admin",
                true,
                true
            )
        );

        var publicImage = new CampaignGalleryImage(
            activeCampaignId,
            new byte[] { 1, 2, 3, 4 },
            "image/png",
            "",
            0,
            adminId
        );
        when(repository.findById(publicImage.getId())).thenReturn(Optional.of(publicImage));
        when(campaigns.getCampaign(activeCampaignId)).thenReturn(
            snapshot(activeCampaignId, CampaignStatus.ACTIVE)
        );

        var publicResp = controller.getImage(publicImage.getId(), null, null);
        String publicCache = publicResp.getHeaders().getFirst(HttpHeaders.CACHE_CONTROL);
        assertNotNull(publicCache);
        assertTrue(publicCache.contains("public"));
        assertTrue(publicCache.contains("max-age=86400"));
        assertTrue(publicCache.contains("immutable"));

        var rangeResp = controller.getImage(publicImage.getId(), "bytes=0-1", null);
        String rangeCache = rangeResp.getHeaders().getFirst(HttpHeaders.CACHE_CONTROL);
        assertNotNull(rangeCache);
        assertTrue(rangeCache.contains("public"));
        assertTrue(rangeCache.contains("immutable"));

        var draftImage = new CampaignGalleryImage(
            draftCampaignId,
            new byte[] { 1, 2, 3, 4 },
            "image/png",
            "",
            0,
            adminId
        );
        when(repository.findById(draftImage.getId())).thenReturn(Optional.of(draftImage));
        when(campaigns.getCampaign(draftCampaignId)).thenReturn(
            snapshot(draftCampaignId, CampaignStatus.DRAFT)
        );

        var draftResp = controller.getImage(draftImage.getId(), null, adminAuth);
        String draftCache = draftResp.getHeaders().getFirst(HttpHeaders.CACHE_CONTROL);
        assertNotNull(draftCache);
        assertTrue(draftCache.contains("no-store"));
        assertTrue(draftCache.contains("private"));

        var proposal = mock(Proposal.class);
        when(proposal.proposerId()).thenReturn(adminId);
        when(proposals.find(proposalId)).thenReturn(Optional.of(proposal));
        var proposalImage = new CampaignGalleryImage(
            null,
            proposalId,
            new byte[] { 1, 2, 3, 4 },
            "image/png",
            "",
            0,
            adminId
        );
        when(repository.findById(proposalImage.getId())).thenReturn(Optional.of(proposalImage));

        var proposalResp = controller.getImage(proposalImage.getId(), null, adminAuth);
        String proposalCache = proposalResp.getHeaders().getFirst(HttpHeaders.CACHE_CONTROL);
        assertNotNull(proposalCache);
        assertTrue(proposalCache.contains("no-store"));
        assertTrue(proposalCache.contains("private"));

        // Verify cover image and expense receipt controllers split public vs private CacheControl
        var commands = mock(CampaignCommandService.class);
        var campaignController = new CampaignController(mock(CampaignReadService.class), commands);
        when(commands.loadCoverImage(activeCampaignId, null)).thenReturn(
            new CampaignCommandService.CoverImageResource(new byte[] { 1 }, "image/jpeg", true)
        );
        when(commands.loadCoverImage(draftCampaignId, adminId)).thenReturn(
            new CampaignCommandService.CoverImageResource(new byte[] { 1 }, "image/jpeg", false)
        );
        String publicCoverCache = campaignController
            .getCoverImage(activeCampaignId, null)
            .getHeaders()
            .getFirst(HttpHeaders.CACHE_CONTROL);
        String draftCoverCache = campaignController
            .getCoverImage(draftCampaignId, adminAuth)
            .getHeaders()
            .getFirst(HttpHeaders.CACHE_CONTROL);
        assertTrue(publicCoverCache != null && publicCoverCache.contains("public") && publicCoverCache.contains("max-age=300"));
        assertTrue(draftCoverCache != null && draftCoverCache.contains("no-store") && draftCoverCache.contains("private"));

        var receiptService = mock(ExpenseReceiptService.class);
        var receiptController = new ExpenseReceiptController(receiptService);
        UUID approvedExpenseId = UUID.randomUUID();
        UUID pendingExpenseId = UUID.randomUUID();
        when(receiptService.download(approvedExpenseId, null)).thenReturn(
            new ExpenseReceiptService.ReceiptData(new byte[] { 1 }, "image/png", true)
        );
        when(receiptService.download(pendingExpenseId, adminId)).thenReturn(
            new ExpenseReceiptService.ReceiptData(new byte[] { 1 }, "image/png", false)
        );
        String approvedReceiptCache = receiptController
            .download(approvedExpenseId, null)
            .getHeaders()
            .getFirst(HttpHeaders.CACHE_CONTROL);
        String pendingReceiptCache = receiptController
            .download(pendingExpenseId, adminAuth)
            .getHeaders()
            .getFirst(HttpHeaders.CACHE_CONTROL);
        assertTrue(approvedReceiptCache != null && approvedReceiptCache.contains("public") && approvedReceiptCache.contains("max-age=300"));
        assertTrue(pendingReceiptCache != null && pendingReceiptCache.contains("no-store") && pendingReceiptCache.contains("private"));
    }
}
