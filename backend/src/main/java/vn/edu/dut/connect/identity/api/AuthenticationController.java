package vn.edu.dut.connect.identity.api;

import static vn.edu.dut.connect.identity.application.IdentityContracts.*;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.dut.connect.identity.application.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthenticationController {

    private final AuthenticationService service;
    private final IdentityAccess access;
    private final RefreshCookie cookies;
    private final PasswordlessLoginService passwordless;

    public AuthenticationController(
        AuthenticationService service,
        IdentityAccess access,
        RefreshCookie cookies,
        PasswordlessLoginService passwordless
    ) {
        this.service = service;
        this.access = access;
        this.cookies = cookies;
        this.passwordless = passwordless;
    }

    @PostMapping("/login-link")
    public ResponseEntity<Void> loginLink(@Valid @RequestBody LoginLinkRequest request) {
        passwordless.request(request);
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/login-link/verify")
    public AuthResponse verifyLoginLink(@RequestParam String token, HttpServletResponse response) {
        Session session = passwordless.verify(token);
        cookies.set(response, session.refreshToken());
        return session.response();
    }

    @PostMapping("/login")
    public AuthResponse login(
        @Valid @RequestBody LoginRequest request,
        HttpServletResponse response
    ) {
        Session session = service.login(request);
        cookies.set(response, session.refreshToken());
        return session.response();
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(
        @CookieValue(name = RefreshCookie.NAME, required = false) String token,
        HttpServletResponse response
    ) {
        Session session = service.refresh(token);
        cookies.set(response, session.refreshToken());
        return session.response();
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
        Authentication authentication,
        @CookieValue(name = RefreshCookie.NAME, required = false) String token,
        HttpServletResponse response
    ) {
        service.logout(UUID.fromString(authentication.getName()), token);
        cookies.clear(response);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/logout-all")
    public ResponseEntity<Void> logoutAll(
        Authentication authentication,
        HttpServletResponse response
    ) {
        service.logoutAll(UUID.fromString(authentication.getName()));
        cookies.clear(response);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public UserSummary me(Authentication authentication) {
        return UserSummary.from(access.activeUser(UUID.fromString(authentication.getName())));
    }
}
