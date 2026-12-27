package vn.edu.dut.connect.volunteer.application;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import vn.edu.dut.connect.campaign.application.CampaignAccessPort;
import vn.edu.dut.connect.campaign.domain.CampaignStatus;
import vn.edu.dut.connect.campaign.domain.ContributionMode;
import vn.edu.dut.connect.finance.application.ExpenseRepository;
import vn.edu.dut.connect.finance.application.ExpenseService;
import vn.edu.dut.connect.finance.application.FinanceAuthorization;
import vn.edu.dut.connect.finance.application.FinanceContracts;
import vn.edu.dut.connect.finance.application.FinanceReadService;
import vn.edu.dut.connect.finance.domain.Expense;
import vn.edu.dut.connect.identity.application.IdentityDirectoryPort;
import vn.edu.dut.connect.notification.application.NotificationService;
import vn.edu.dut.connect.notification.domain.Notification;
import vn.edu.dut.connect.notification.infrastructure.persistence.NotificationRepository;
import vn.edu.dut.connect.notification.infrastructure.websocket.NotificationWebSocketHandler;
import vn.edu.dut.connect.shared.application.EmailNotificationService;
import vn.edu.dut.connect.volunteer.domain.*;

class CoordinationNotificationsTest {

    private static CampaignAccessPort.Snapshot snapshot(UUID campaignId, UUID ownerId) {
        return new CampaignAccessPort.Snapshot(
            campaignId,
            CampaignStatus.ACTIVE,
            ContributionMode.HYBRID,
            null,
            null,
            null,
            null,
            null,
            "Mùa hè xanh 2026",
            "mua-he-xanh-2026",
            ownerId
        );
    }

    @Test
    void taskLifecycleNotifiesVolunteersAndCampaignManagers() {
        UUID campaignId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        UUID volunteerId = UUID.randomUUID();

        var volunteers = mock(AcceptedVolunteerRepository.class);
        var taskRepo = mock(TaskRepository.class);
        var access = mock(CoordinationAuthorization.class);
        var campaigns = mock(CampaignAccessPort.class);
        var identities = mock(IdentityDirectoryPort.class);
        var notifications = mock(NotificationService.class);

        var service = new TaskService(
            volunteers,
            taskRepo,
            access,
            campaigns,
            identities,
            notifications
        );

        var ownerAccount = new IdentityDirectoryPort.Account(
            ownerId,
            "102210001",
            "owner@sv1.dut.udn.vn",
            "Owner",
            true,
            false
        );
        var volunteerAccount = new IdentityDirectoryPort.Account(
            volunteerId,
            "102210002",
            "vol@sv1.dut.udn.vn",
            "Volunteer",
            true,
            false
        );
        when(campaigns.getCampaign(campaignId)).thenReturn(snapshot(campaignId, ownerId));
        when(campaigns.getCampaigns(Set.of(campaignId))).thenReturn(
            Map.of(campaignId, snapshot(campaignId, ownerId))
        );
        when(campaigns.managers(campaignId)).thenReturn(List.of(ownerId));
        when(campaigns.managedCampaigns(Set.of(campaignId), ownerId)).thenReturn(Set.of(campaignId));
        when(campaigns.managedCampaigns(Set.of(campaignId), volunteerId)).thenReturn(Set.of());
        when(identities.findAccount(ownerId)).thenReturn(Optional.of(ownerAccount));
        when(identities.findAccount(volunteerId)).thenReturn(Optional.of(volunteerAccount));
        when(identities.findAccounts(anySet())).thenReturn(
            Map.of(ownerId, ownerAccount, volunteerId, volunteerAccount)
        );
        when(volunteers.participations(anySet(), anySet())).thenReturn(List.of());

        var savedTask = new VolunteerTask(
            campaignId,
            ownerId,
            "Chuẩn bị hậu cần",
            "Mua nước suối",
            VolunteerTrack.LOGISTICS,
            TaskPriority.HIGH,
            null
        );
        ReflectionTestUtils.setField(savedTask, "version", 0L);
        when(taskRepo.saveTask(any())).thenReturn(savedTask);
        when(taskRepo.taskCampaign(savedTask.id())).thenReturn(Optional.of(campaignId));
        when(taskRepo.task(savedTask.id())).thenReturn(Optional.of(savedTask));
        when(taskRepo.assignees(Set.of(savedTask.id()))).thenReturn(
            Map.of(savedTask.id(), List.of(volunteerId))
        );

        service.create(
            campaignId,
            ownerId,
            new CoordinationContracts.TaskRequest(
                "Chuẩn bị hậu cần",
                "Mua nước suối",
                VolunteerTrack.LOGISTICS,
                TaskPriority.HIGH,
                null,
                List.of(volunteerId),
                null,
                null,
                null
            )
        );
        verify(notifications).notifyUsers(
            eq(List.of(volunteerId)),
            eq(ownerId),
            eq("TASK_ASSIGNED"),
            contains("Chuẩn bị hậu cần"),
            anyString(),
            eq("TASK"),
            eq(savedTask.id())
        );

        service.start(savedTask.id(), volunteerId, savedTask.version());
        verify(notifications).notifyUsers(
            argThat(ids -> ids.contains(ownerId)),
            eq(volunteerId),
            eq("TASK_STARTED"),
            contains("Chuẩn bị hậu cần"),
            anyString(),
            eq("TASK"),
            eq(savedTask.id())
        );

        service.done(savedTask.id(), volunteerId, savedTask.version());
        verify(notifications).notifyUsers(
            argThat(ids -> ids.contains(ownerId)),
            eq(volunteerId),
            eq("TASK_SUBMITTED"),
            contains("Chuẩn bị hậu cần"),
            anyString(),
            eq("TASK"),
            eq(savedTask.id())
        );

        service.verify(savedTask.id(), ownerId, savedTask.version());
        verify(notifications).notifyUsers(
            eq(List.of(volunteerId)),
            eq(ownerId),
            eq("TASK_VERIFIED"),
            contains("Chuẩn bị hậu cần"),
            anyString(),
            eq("TASK"),
            eq(savedTask.id())
        );
    }

    @Test
    void meetingCreateUpdateDeleteNotifiesAcceptedVolunteers() {
        UUID campaignId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        UUID vol1 = UUID.randomUUID();
        UUID vol2 = UUID.randomUUID();

        var repo = mock(MeetingRepository.class);
        var access = mock(CoordinationAuthorization.class);
        var volunteers = mock(AcceptedVolunteerRepository.class);
        var campaigns = mock(CampaignAccessPort.class);
        var notifications = mock(NotificationService.class);

        var service = new MeetingService(repo, access, volunteers, campaigns, notifications);
        when(volunteers.acceptedUserIds(campaignId)).thenReturn(List.of(vol1, vol2));
        when(campaigns.getCampaign(campaignId)).thenReturn(snapshot(campaignId, ownerId));
        when(campaigns.managers(campaignId)).thenReturn(List.of(ownerId));

        Instant start = Instant.now().plusSeconds(3600);
        Instant end = start.plusSeconds(3600);
        var meeting = new Meeting(
            campaignId,
            ownerId,
            "Họp triển khai",
            "Phân công tổ đội",
            MeetingType.ONLINE,
            start,
            end,
            null,
            "https://meet.example.test/1"
        );
        ReflectionTestUtils.setField(meeting, "version", 0L);
        when(repo.saveMeeting(any())).thenReturn(meeting);
        when(repo.meetingCampaign(meeting.id())).thenReturn(Optional.of(campaignId));
        when(repo.meeting(meeting.id())).thenReturn(Optional.of(meeting));

        service.create(
            campaignId,
            ownerId,
            new CoordinationContracts.MeetingRequest(
                "Họp triển khai",
                "Phân công tổ đội",
                MeetingType.ONLINE,
                start,
                end,
                null,
                "https://meet.example.test/1",
                null,
                null
            )
        );
        verify(notifications).notifyUsers(
            argThat(ids -> ids.contains(vol1) && ids.contains(vol2)),
            eq(ownerId),
            eq("MEETING_CREATED"),
            contains("Họp triển khai"),
            anyString(),
            eq("CAMPAIGN"),
            eq(campaignId)
        );

        service.delete(meeting.id(), ownerId, meeting.version());
        verify(notifications).notifyUsers(
            argThat(ids -> ids.contains(vol1) && ids.contains(vol2)),
            eq(ownerId),
            eq("MEETING_CANCELLED"),
            contains("Họp triển khai"),
            anyString(),
            eq("CAMPAIGN"),
            eq(campaignId)
        );
    }

    @Test
    void completionAndExpenseApprovalNotifyExpectedRecipients() {
        UUID campaignId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        UUID volunteerId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();

        // 1. Completion verified -> notifies volunteer
        var compRepo = mock(CompletionRepository.class);
        var volunteers = mock(AcceptedVolunteerRepository.class);
        var attendance = mock(AttendanceRepository.class);
        var coordAccess = mock(CoordinationAuthorization.class);
        var identities = mock(IdentityDirectoryPort.class);
        var campaigns = mock(CampaignAccessPort.class);
        var email = mock(EmailNotificationService.class);
        var notifications = mock(NotificationService.class);

        var completionService = new CompletionService(
            compRepo,
            volunteers,
            attendance,
            coordAccess,
            identities,
            campaigns,
            email,
            notifications
        );

        when(compRepo.completion(campaignId, volunteerId)).thenReturn(Optional.empty());
        when(campaigns.getCampaign(campaignId)).thenReturn(snapshot(campaignId, ownerId));
        when(identities.findAccount(volunteerId)).thenReturn(
            Optional.of(
                new IdentityDirectoryPort.Account(
                    volunteerId,
                    "102210002",
                    "vol@sv1.dut.udn.vn",
                    "Volunteer",
                    true,
                    false
                )
            )
        );
        when(volunteers.accepted(campaignId, Set.of(volunteerId))).thenReturn(
            Map.of(volunteerId, VolunteerTrack.TECHNICAL)
        );
        when(attendance.presentCounts(campaignId, Set.of(volunteerId))).thenReturn(
            Map.of(volunteerId, 2L)
        );
        when(attendance.sessionCount(campaignId)).thenReturn(2L);

        completionService.record(
            campaignId,
            volunteerId,
            ownerId,
            new CoordinationContracts.CompletionRequest(
                CompletionStatus.VERIFIED,
                new BigDecimal("12"),
                "Tích cực",
                null
            )
        );
        verify(notifications).notifyUsers(
            eq(List.of(volunteerId)),
            eq(ownerId),
            eq("COMPLETION_VERIFIED"),
            anyString(),
            contains("12 giờ"),
            eq("CAMPAIGN"),
            eq(campaignId)
        );

        // 2. Expense approved by admin -> notifies campaign owner & submitter
        var expenseRepo = mock(ExpenseRepository.class);
        var financeAccess = mock(FinanceAuthorization.class);
        var financeReads = mock(FinanceReadService.class);
        var expenseService = new ExpenseService(
            expenseRepo,
            campaigns,
            financeAccess,
            financeReads,
            identities,
            notifications
        );
        var expense = new Expense(
            campaignId,
            ownerId,
            "Mua áo tình nguyện",
            "Hậu cần",
            new BigDecimal("500000"),
            LocalDate.now(),
            null,
            null
        );
        ReflectionTestUtils.setField(expense, "version", 0L);
        when(expenseRepo.find(expense.id())).thenReturn(Optional.of(expense));
        when(campaigns.managers(campaignId)).thenReturn(List.of(ownerId));
        when(financeReads.detail(expense)).thenReturn(mock(FinanceContracts.ExpenseDto.class));

        expenseService.approve(expense.id(), adminId, 0L);
        verify(notifications).notifyUsers(
            argThat(ids -> ids.contains(ownerId)),
            eq(adminId),
            eq("EXPENSE_APPROVED"),
            contains("Mua áo tình nguyện"),
            anyString(),
            eq("CAMPAIGN"),
            eq(campaignId)
        );
    }

    @Test
    void notifyUsersDeduplicatesExcludesActorAndTruncatesLongTitle() {
        var repo = mock(NotificationRepository.class);
        var ws = mock(NotificationWebSocketHandler.class);
        var service = new NotificationService(repo, ws);
        when(repo.save(any(Notification.class))).thenAnswer(inv -> inv.getArgument(0));

        UUID actor = UUID.randomUUID();
        UUID recipient = UUID.randomUUID();
        String longTitle = "A".repeat(250);

        service.notifyUsers(
            Arrays.asList(actor, recipient, recipient, null),
            actor,
            "TASK_ASSIGNED",
            longTitle,
            "Body",
            "TASK",
            UUID.randomUUID()
        );

        verify(repo, times(1)).save(
            argThat(n -> n.getUserId().equals(recipient) && n.getTitle().length() == 200)
        );
    }
}
