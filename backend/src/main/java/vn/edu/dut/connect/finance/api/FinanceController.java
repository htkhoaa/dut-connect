package vn.edu.dut.connect.finance.api;

import static vn.edu.dut.connect.finance.application.FinanceContracts.*;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.dut.connect.finance.application.FinanceReadService;

@RestController
@RequestMapping("/api/v1")
public class FinanceController {

    private final FinanceReadService reads;

    public FinanceController(FinanceReadService reads) {
        this.reads = reads;
    }

    @GetMapping("/campaigns/fundraising-progress")
    public List<FundraisingProgress> progress(
        @RequestParam Set<UUID> campaignIds,
        Authentication a
    ) {
        return reads.progress(campaignIds, actor(a));
    }

    @GetMapping("/campaigns/{campaign}/financial-summary")
    public FinancialSummary summary(@PathVariable UUID campaign, Authentication a) {
        return reads.summary(campaign, actor(a));
    }

    private UUID actor(Authentication a) {
        return a == null ? null : UUID.fromString(a.getName());
    }
}
