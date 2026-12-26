package vn.edu.dut.connect.campaign.api;

import static vn.edu.dut.connect.campaign.application.CampaignContracts.*;

import jakarta.validation.Valid;
import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.edu.dut.connect.campaign.application.*;
import vn.edu.dut.connect.campaign.domain.*;
import vn.edu.dut.connect.shared.api.CurrentActor;
import vn.edu.dut.connect.shared.api.PageResponse;
import vn.edu.dut.connect.shared.api.UploadedFiles;
import vn.edu.dut.connect.shared.application.ApplicationFailure;

@RestController
@RequestMapping("/api/v1")
public class CampaignController {

    private final CampaignReadService views;
    private final CampaignCommandService commands;

    public CampaignController(CampaignReadService views, CampaignCommandService commands) {
        this.views = views;
        this.commands = commands;
    }

    @GetMapping("/campaigns")
    public PageResponse<CampaignSummary> list(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(required = false) String q,
        @RequestParam(required = false) CampaignStatus status,
        @RequestParam(required = false) UUID categoryId,
        @RequestParam(required = false) ContributionMode contributionMode,
        @RequestParam(required = false) UUID organizationId,
        @RequestParam(required = false) OrganizerType organizerType,
        @RequestParam(defaultValue = "newest") String sort
    ) {
        return PageResponse.from(
            views.browse(
                new CampaignQuery(
                    page,
                    size,
                    q,
                    status,
                    categoryId,
                    contributionMode,
                    organizationId,
                    organizerType,
                    sort
                )
            )
        );
    }

    @GetMapping("/me/campaigns")
    public PageResponse<CampaignSummary> mine(
        Authentication auth,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(required = false) String q,
        @RequestParam(required = false) CampaignStatus status,
        @RequestParam(required = false) UUID categoryId,
        @RequestParam(required = false) ContributionMode contributionMode,
        @RequestParam(required = false) UUID organizationId,
        @RequestParam(required = false) OrganizerType organizerType,
        @RequestParam(defaultValue = "newest") String sort
    ) {
        return PageResponse.from(
            views.mine(
                CurrentActor.id(auth),
                new CampaignQuery(
                    page,
                    size,
                    q,
                    status,
                    categoryId,
                    contributionMode,
                    organizationId,
                    organizerType,
                    sort
                )
            )
        );
    }

    @GetMapping("/campaigns/{idOrSlug}")
    public CampaignDetail get(@PathVariable String idOrSlug, Authentication auth) {
        return views.get(idOrSlug, auth == null ? null : CurrentActor.id(auth));
    }

    @PatchMapping("/campaigns/{id}")
    public CampaignDetail edit(
        @PathVariable UUID id,
        Authentication auth,
        @Valid @RequestBody PatchRequest request
    ) {
        return commands.edit(id, CurrentActor.id(auth), request);
    }

    @PostMapping("/campaigns/{id}/open")
    public CampaignDetail open(
        @PathVariable UUID id,
        Authentication auth,
        @Valid @RequestBody VersionRequest request
    ) {
        return commands.transition(id, CurrentActor.id(auth), request, CampaignStatus.OPEN);
    }

    @PostMapping("/campaigns/{id}/start")
    public CampaignDetail start(
        @PathVariable UUID id,
        Authentication auth,
        @Valid @RequestBody VersionRequest request
    ) {
        return commands.transition(id, CurrentActor.id(auth), request, CampaignStatus.ACTIVE);
    }

    @PostMapping("/campaigns/{id}/complete")
    public CampaignDetail complete(
        @PathVariable UUID id,
        Authentication auth,
        @Valid @RequestBody VersionRequest request
    ) {
        return commands.transition(id, CurrentActor.id(auth), request, CampaignStatus.COMPLETED);
    }

    @PostMapping("/campaigns/{id}/cancel")
    public CampaignDetail cancel(
        @PathVariable UUID id,
        Authentication auth,
        @Valid @RequestBody VersionRequest request
    ) {
        return commands.transition(id, CurrentActor.id(auth), request, CampaignStatus.CANCELLED);
    }

    @PostMapping(
        value = "/campaigns/{id}/cover-image",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public CampaignDetail uploadCoverImage(
        @PathVariable UUID id,
        Authentication auth,
        @RequestParam("file") MultipartFile file
    ) throws IOException {
        var uploaded = UploadedFiles.image(file);
        return commands.uploadCoverImage(
            id,
            CurrentActor.id(auth),
            uploaded.bytes(),
            uploaded.contentType()
        );
    }

    @GetMapping("/campaigns/{id}/cover-image")
    public ResponseEntity<byte[]> getCoverImage(@PathVariable UUID id, Authentication auth) {
        var campaign = commands.loadCampaignForCover(
            id,
            auth == null ? null : CurrentActor.id(auth)
        );
        if (!campaign.hasCoverImage()) {
            throw ApplicationFailure.missing("No cover image uploaded for this campaign");
        }
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePrivate())
            .contentType(
                MediaType.parseMediaType(
                    campaign.coverImageContentType() != null
                        ? campaign.coverImageContentType()
                        : "image/jpeg"
                )
            )
            .body(campaign.coverImageData());
    }

    @DeleteMapping("/campaigns/{id}/cover-image")
    public CampaignDetail deleteCoverImage(@PathVariable UUID id, Authentication auth) {
        return commands.clearCoverImage(id, CurrentActor.id(auth));
    }
}
