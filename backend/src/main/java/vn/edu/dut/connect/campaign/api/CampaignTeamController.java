package vn.edu.dut.connect.campaign.api;

import static vn.edu.dut.connect.campaign.application.CampaignContracts.*;

import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.dut.connect.campaign.application.CampaignSkillsService;
import vn.edu.dut.connect.shared.api.CurrentActor;

@RestController
@RequestMapping("/api/v1/campaigns/{id}")
public class CampaignTeamController {

    private final CampaignSkillsService skills;

    public CampaignTeamController(CampaignSkillsService skills) {
        this.skills = skills;
    }

    @PutMapping("/skill-requirements")
    public CampaignDetail replace(
        @PathVariable UUID id,
        Authentication auth,
        @Valid @RequestBody SkillsRequest request
    ) {
        return skills.replace(id, CurrentActor.id(auth), request);
    }
}
