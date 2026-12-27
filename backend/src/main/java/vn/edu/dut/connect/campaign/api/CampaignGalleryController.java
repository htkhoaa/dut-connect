package vn.edu.dut.connect.campaign.api;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.edu.dut.connect.campaign.application.*;
import vn.edu.dut.connect.campaign.domain.*;
import vn.edu.dut.connect.campaign.infrastructure.persistence.CampaignGalleryRepository;
import vn.edu.dut.connect.shared.api.CurrentActor;
import vn.edu.dut.connect.shared.api.UploadedFiles;
import vn.edu.dut.connect.shared.application.ApplicationFailure;

@RestController
@RequestMapping("/api/v1")
public class CampaignGalleryController {

    public static final int MAX_GALLERY_ITEMS = 15;
    public static final int MAX_GALLERY_VIDEOS = 2;

    private final CampaignGalleryRepository repository;
    private final CampaignAccessPort campaigns;
    private final ProposalRepository proposals;
    private final CampaignAuthorization access;

    public CampaignGalleryController(
        CampaignGalleryRepository repository,
        CampaignAccessPort campaigns,
        ProposalRepository proposals,
        CampaignAuthorization access
    ) {
        this.repository = repository;
        this.campaigns = campaigns;
        this.proposals = proposals;
        this.access = access;
    }

    public record GalleryItemDto(
        UUID id,
        UUID campaignId,
        String caption,
        String contentType,
        int sortOrder,
        Instant createdAt,
        String imageUrl
    ) {}

    @GetMapping("/campaigns/{id}/gallery")
    public List<GalleryItemDto> list(@PathVariable UUID id, Authentication auth) {
        visibleCampaign(id, actor(auth));
        return repository.campaignMetadata(id).stream().map(this::dto).toList();
    }

    @GetMapping("/proposals/{id}/gallery")
    public List<GalleryItemDto> listProposalGallery(@PathVariable UUID id, Authentication auth) {
        visibleProposal(id, actor(auth));
        return repository.proposalMetadata(id).stream().map(this::dto).toList();
    }

    @GetMapping("/campaigns/gallery/{imageId}/image")
    public ResponseEntity<byte[]> getImage(
        @PathVariable UUID imageId,
        @RequestHeader(value = HttpHeaders.RANGE, required = false) String rangeHeader,
        Authentication auth
    ) {
        var image = find(imageId);
        boolean publicCacheable;
        if (image.getCampaignId() != null) {
            var campaign = visibleCampaign(image.getCampaignId(), actor(auth));
            publicCacheable = campaign.status() != CampaignStatus.DRAFT;
        } else {
            visibleProposal(image.getProposalId(), actor(auth));
            publicCacheable = false;
        }
        CacheControl cacheControl = publicCacheable
            ? CacheControl.maxAge(24, TimeUnit.HOURS).cachePublic().immutable()
            : CacheControl.noStore().cachePrivate();
        byte[] data = image.getImageData();
        MediaType mediaType = MediaType.parseMediaType(image.getContentType());
        long totalLength = data.length;

        if (rangeHeader != null && rangeHeader.startsWith("bytes=") && totalLength > 0) {
            String spec = rangeHeader.substring("bytes=".length()).split(",")[0].trim();
            String[] bounds = spec.split("-", 2);
            try {
                long start = bounds[0].isEmpty()
                    ? Math.max(0, totalLength - Long.parseLong(bounds[1]))
                    : Long.parseLong(bounds[0]);
                long end = (bounds.length > 1 && !bounds[1].isEmpty() && !bounds[0].isEmpty())
                    ? Math.min(totalLength - 1, Long.parseLong(bounds[1]))
                    : totalLength - 1;
                if (start < 0 || start >= totalLength || end < start) {
                    return ResponseEntity.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                        .header(HttpHeaders.CONTENT_RANGE, "bytes */" + totalLength)
                        .build();
                }
                int sliceLength = (int) (end - start + 1);
                byte[] slice = new byte[sliceLength];
                System.arraycopy(data, (int) start, slice, 0, sliceLength);
                return ResponseEntity.status(HttpStatus.PARTIAL_CONTENT)
                    .contentType(mediaType)
                    .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                    .header(
                        HttpHeaders.CONTENT_RANGE,
                        "bytes " + start + "-" + end + "/" + totalLength
                    )
                    .contentLength(sliceLength)
                    .cacheControl(cacheControl)
                    .body(slice);
            } catch (NumberFormatException ignored) {
                /* Fall through to full response for malformed Range headers. */
            }
        }

        return ResponseEntity.ok()
            .contentType(mediaType)
            .header(HttpHeaders.ACCEPT_RANGES, "bytes")
            .contentLength(totalLength)
            .cacheControl(cacheControl)
            .body(data);
    }

    @PostMapping(value = "/proposals/{id}/gallery", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public GalleryItemDto uploadProposal(
        @PathVariable UUID id,
        Authentication auth,
        @RequestParam("file") MultipartFile file,
        @RequestParam(required = false) String caption,
        @RequestParam(defaultValue = "0") int sortOrder
    ) throws IOException {
        UUID actor = requiredActor(auth);
        var proposal = proposals
            .find(id)
            .orElseThrow(() -> ApplicationFailure.missing("Proposal not found"));
        if (!proposal.proposerId().equals(actor)) denied();
        if (
            proposal.status() == ProposalStatus.APPROVED ||
            proposal.status() == ProposalStatus.CANCELLED
        ) throw ApplicationFailure.conflict("Proposal no longer accepts image changes");
        return save(null, id, file, caption, sortOrder, actor);
    }

    @PostMapping(value = "/campaigns/{id}/gallery", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public GalleryItemDto upload(
        @PathVariable UUID id,
        Authentication auth,
        @RequestParam("file") MultipartFile file,
        @RequestParam(required = false) String caption,
        @RequestParam(defaultValue = "0") int sortOrder
    ) throws IOException {
        UUID actor = requiredActor(auth);
        access.manager(id, actor);
        var campaign = campaigns.getCampaign(id);
        if (campaign.status() == CampaignStatus.CANCELLED) {
            throw ApplicationFailure.conflict("Cancelled campaign no longer accepts gallery changes");
        }
        return save(id, null, file, caption, sortOrder, actor);
    }

    @DeleteMapping("/campaigns/gallery/{imageId}")
    public ResponseEntity<Void> delete(@PathVariable UUID imageId, Authentication auth) {
        UUID actor = requiredActor(auth);
        var image = find(imageId);
        if (image.getCampaignId() != null) {
            access.manager(image.getCampaignId(), actor);
            var campaign = campaigns.getCampaign(image.getCampaignId());
            if (campaign.status() == CampaignStatus.CANCELLED) {
                throw ApplicationFailure.conflict(
                    "Cancelled campaign no longer accepts gallery changes"
                );
            }
        } else {
            var proposal = proposals
                .find(image.getProposalId())
                .orElseThrow(() -> ApplicationFailure.missing("Proposal not found"));
            if (!proposal.proposerId().equals(actor)) denied();
            if (
                proposal.status() == ProposalStatus.APPROVED ||
                proposal.status() == ProposalStatus.CANCELLED
            ) {
                throw ApplicationFailure.conflict("Proposal no longer accepts image changes");
            }
        }
        repository.delete(image);
        return ResponseEntity.noContent().build();
    }

    private GalleryItemDto save(
        UUID campaign,
        UUID proposal,
        MultipartFile file,
        String caption,
        int sortOrder,
        UUID actor
    ) throws IOException {
        if (caption != null && caption.trim().length() > 300) throw new ApplicationFailure(
            400,
            "VALIDATION_ERROR",
            "Caption must not exceed 300 characters"
        );
        long existingCount =
            campaign != null
                ? repository.countByCampaignId(campaign)
                : repository.countByProposalId(proposal);
        if (existingCount >= MAX_GALLERY_ITEMS) {
            throw new ApplicationFailure(
                400,
                "VALIDATION_ERROR",
                "Thư viện chỉ cho phép tối đa " + MAX_GALLERY_ITEMS + " tệp (ảnh & video)"
            );
        }
        var uploaded = UploadedFiles.galleryMedia(file);
        if (uploaded.contentType().toLowerCase(java.util.Locale.ROOT).startsWith("video/")) {
            long existingVideos =
                campaign != null
                    ? repository.countVideosByCampaignId(campaign)
                    : repository.countVideosByProposalId(proposal);
            if (existingVideos >= MAX_GALLERY_VIDEOS) {
                throw new ApplicationFailure(
                    400,
                    "VALIDATION_ERROR",
                    "Thư viện chỉ cho phép tối đa " + MAX_GALLERY_VIDEOS + " video"
                );
            }
        }
        var image = repository.save(
            new CampaignGalleryImage(
                campaign,
                proposal,
                uploaded.bytes(),
                uploaded.contentType(),
                caption == null ? "" : caption.trim(),
                sortOrder,
                actor
            )
        );
        return new GalleryItemDto(
            image.getId(),
            campaign == null ? proposal : campaign,
            image.getCaption(),
            image.getContentType(),
            image.getSortOrder(),
            image.getCreatedAt(),
            imageUrl(image.getId())
        );
    }

    private CampaignAccessPort.Snapshot visibleCampaign(UUID id, UUID actor) {
        var campaign = campaigns.getCampaign(id);
        if (
            campaign.status() == CampaignStatus.DRAFT &&
            (actor == null || (!access.active(actor).admin() && !campaigns.isManager(id, actor)))
        ) throw ApplicationFailure.missing("Campaign not found");
        return campaign;
    }

    private void visibleProposal(UUID id, UUID actor) {
        var proposal = proposals
            .find(id)
            .orElseThrow(() -> ApplicationFailure.missing("Proposal not found"));
        if (
            actor == null || (!access.active(actor).admin() && !proposal.proposerId().equals(actor))
        ) throw ApplicationFailure.missing("Proposal not found");
    }

    private CampaignGalleryImage find(UUID id) {
        return repository
            .findById(id)
            .orElseThrow(() -> ApplicationFailure.missing("Image not found"));
    }

    private GalleryItemDto dto(CampaignGalleryRepository.Metadata image) {
        return new GalleryItemDto(
            image.getId(),
            image.getCampaignId() == null ? image.getProposalId() : image.getCampaignId(),
            image.getCaption(),
            image.getContentType(),
            image.getSortOrder(),
            image.getCreatedAt(),
            imageUrl(image.getId())
        );
    }

    private String imageUrl(UUID id) {
        return "/api/v1/campaigns/gallery/" + id + "/image";
    }

    private UUID actor(Authentication auth) {
        return auth == null ? null : CurrentActor.id(auth);
    }

    private UUID requiredActor(Authentication auth) {
        UUID actor = actor(auth);
        if (actor == null) throw new ApplicationFailure(
            401,
            "AUTHENTICATION_REQUIRED",
            "Login required"
        );
        return actor;
    }

    private void denied() {
        throw new ApplicationFailure(403, "ACCESS_DENIED", "Gallery permission required");
    }
}
