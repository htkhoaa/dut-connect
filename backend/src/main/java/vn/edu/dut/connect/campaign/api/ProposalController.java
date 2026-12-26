package vn.edu.dut.connect.campaign.api;

import static vn.edu.dut.connect.campaign.application.CampaignContracts.*;

import jakarta.validation.Valid;
import java.io.IOException;
import java.net.URI;
import java.util.UUID;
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
@RequestMapping("/api/v1/proposals")
public class ProposalController {

    private final ProposalService service;

    public ProposalController(ProposalService service) {
        this.service = service;
    }

    @GetMapping("/mine")
    public PageResponse<ProposalSummary> mine(
        Authentication auth,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(required = false) String q
    ) {
        return PageResponse.from(
            service.mine(
                CurrentActor.id(auth),
                new CampaignQuery(page, size, q, null, null, null, null, null)
            )
        );
    }

    @GetMapping("/{id}")
    public ProposalDetail get(Authentication auth, @PathVariable UUID id) {
        return service.get(id, CurrentActor.id(auth));
    }

    @PostMapping
    public ResponseEntity<ProposalDetail> create(
        Authentication auth,
        @Valid @RequestBody CreateRequest request
    ) {
        var result = service.create(CurrentActor.id(auth), request);
        return ResponseEntity.created(URI.create("/api/v1/proposals/" + result.id())).body(result);
    }

    @PatchMapping("/{id}")
    public ProposalDetail edit(
        Authentication auth,
        @PathVariable UUID id,
        @Valid @RequestBody PatchRequest request
    ) {
        return service.edit(id, CurrentActor.id(auth), request);
    }

    @PostMapping("/{id}/cancel")
    public ProposalDetail cancel(
        Authentication auth,
        @PathVariable UUID id,
        @RequestBody VersionRequest request
    ) {
        return service.cancel(id, CurrentActor.id(auth), request);
    }

    @PostMapping("/{id}/submit")
    public ProposalDetail submit(
        Authentication auth,
        @PathVariable UUID id,
        @RequestBody VersionRequest request
    ) {
        return service.submit(id, CurrentActor.id(auth), request);
    }

    @PostMapping(value = "/{id}/donation-qr", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProposalDetail uploadDonationQr(
        Authentication auth,
        @PathVariable UUID id,
        @RequestParam("file") MultipartFile file
    ) throws IOException {
        var uploaded = UploadedFiles.image(file);
        return service.uploadDonationQr(
            id,
            CurrentActor.id(auth),
            uploaded.bytes(),
            uploaded.contentType()
        );
    }

    @GetMapping("/{id}/donation-qr")
    public ResponseEntity<byte[]> getDonationQr(Authentication auth, @PathVariable UUID id) {
        var proposal = service.loadProposalForQr(id, CurrentActor.id(auth));
        if (!proposal.hasDonationQr()) {
            throw ApplicationFailure.missing("No donation QR uploaded for this proposal");
        }
        return ResponseEntity.ok()
            .cacheControl(CacheControl.noStore())
            .contentType(
                MediaType.parseMediaType(
                    proposal.donationQrContentType() != null
                        ? proposal.donationQrContentType()
                        : "image/jpeg"
                )
            )
            .body(proposal.donationQrData());
    }

    @DeleteMapping("/{id}/donation-qr")
    public ProposalDetail deleteDonationQr(Authentication auth, @PathVariable UUID id) {
        return service.clearDonationQr(id, CurrentActor.id(auth));
    }

    @PostMapping(value = "/{id}/cover-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProposalDetail uploadCoverImage(
        Authentication auth,
        @PathVariable UUID id,
        @RequestParam("file") MultipartFile file
    ) throws IOException {
        var uploaded = UploadedFiles.image(file);
        return service.uploadCoverImage(
            id,
            CurrentActor.id(auth),
            uploaded.bytes(),
            uploaded.contentType()
        );
    }

    @GetMapping("/{id}/cover-image")
    public ResponseEntity<byte[]> getCoverImage(Authentication auth, @PathVariable UUID id) {
        var proposal = service.loadProposalForQr(id, CurrentActor.id(auth));
        if (!proposal.hasCoverImage()) {
            throw ApplicationFailure.missing("No cover image uploaded for this proposal");
        }
        return ResponseEntity.ok()
            .cacheControl(CacheControl.noStore())
            .contentType(
                MediaType.parseMediaType(
                    proposal.coverImageContentType() != null
                        ? proposal.coverImageContentType()
                        : "image/jpeg"
                )
            )
            .body(proposal.coverImageData());
    }

    @DeleteMapping("/{id}/cover-image")
    public ProposalDetail deleteCoverImage(Authentication auth, @PathVariable UUID id) {
        return service.clearCoverImage(id, CurrentActor.id(auth));
    }
}
