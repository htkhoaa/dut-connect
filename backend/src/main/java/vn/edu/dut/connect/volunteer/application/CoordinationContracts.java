package vn.edu.dut.connect.volunteer.application;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import vn.edu.dut.connect.volunteer.domain.*;

public final class CoordinationContracts {

    private CoordinationContracts() {}

    public record MeetingRequest(
        String title,
        String description,
        MeetingType meetingType,
        Instant startsAt,
        Instant endsAt,
        String location,
        String meetingUrl,
        Set<String> clearFields,
        @PositiveOrZero Long version
    ) {}

    public record TaskRequest(
        String title,
        String description,
        VolunteerTrack track,
        TaskPriority priority,
        Instant dueAt,
        List<UUID> assigneeUserIds,
        TaskStatus status,
        Set<String> clearFields,
        @PositiveOrZero Long version
    ) {}

    public record CompletionRequest(
        @NotNull CompletionStatus status,
        BigDecimal verifiedHours,
        @Size(max = 1000) String note,
        @PositiveOrZero Long version
    ) {}

    public record AssigneeDto(
        UUID userId,
        String fullName,
        String studentId,
        VolunteerTrack assignedTrack
    ) {}

    public record MeetingDto(
        UUID id,
        UUID campaignId,
        String title,
        String description,
        MeetingType meetingType,
        Instant startsAt,
        Instant endsAt,
        String location,
        String meetingUrl,
        UUID createdByUserId,
        Instant createdAt,
        Instant updatedAt,
        Long version,
        boolean canManage
    ) {}

    public record TaskDto(
        UUID id,
        UUID campaignId,
        String campaignTitle,
        String title,
        String description,
        VolunteerTrack track,
        TaskPriority priority,
        Instant dueAt,
        TaskStatus status,
        List<AssigneeDto> assignees,
        UUID createdByUserId,
        UUID verifiedByUserId,
        Instant verifiedAt,
        Instant createdAt,
        Instant updatedAt,
        Long version,
        boolean canManage,
        boolean canProgress
    ) {}

    public record CompletionDto(
        UUID id,
        UUID campaignId,
        UUID userId,
        String fullName,
        String studentId,
        VolunteerTrack assignedTrack,
        CompletionStatus status,
        String verifiedHours,
        String note,
        UUID verifiedByUserId,
        Instant verifiedAt,
        Instant createdAt,
        Instant updatedAt,
        Long version
    ) {}

    public record HistoryDto(
        UUID campaignId,
        String campaignTitle,
        String campaignSlug,
        VolunteerTrack assignedTrack,
        CompletionStatus completionStatus,
        String verifiedHours,
        Instant verifiedAt,
        String note
    ) {}
}
