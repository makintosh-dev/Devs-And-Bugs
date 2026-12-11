package com.devsandbugs.service;

import com.devsandbugs.exception.ApiException;
import com.devsandbugs.model.User;
import com.devsandbugs.repository.UserRepository;
import com.devsandbugs.security.JwtUtil;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthService(UserRepository userRepo, PasswordEncoder passwordEncoder, JwtUtil jwtUtil) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> login(Map<String, Object> body) {
        String email = body.get("email") != null ? body.get("email").toString().trim() : "";
        String password = body.get("password") != null ? body.get("password").toString() : "";

        if (email.isEmpty() || password.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Email and password are required.");
        }

        User user = userRepo.findByEmailIgnoreCase(email)
            .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password."));

        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }
        if (!user.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Account is deactivated. Contact an administrator.");
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("token", jwtUtil.createToken(user));
        result.put("user", userToMap(user));
        return result;
    }

    @Transactional
    public Map<String, Object> updateProfile(User actor, Map<String, Object> body) {
        User user = userRepo.findById(actor.getId())
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));

        if (body.containsKey("name") && body.get("name") != null) {
            String name = body.get("name").toString().trim();
            if (name.length() < 2) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Name must be at least 2 characters.");
            }
            user.setName(name);
        }

        if (body.containsKey("newPassword") && body.get("newPassword") != null) {
            String newPass = body.get("newPassword").toString();
            if (!newPass.isBlank()) {
                String currentPass = body.get("currentPassword") != null ? body.get("currentPassword").toString() : "";
                if (!passwordEncoder.matches(currentPass, user.getPasswordHash())) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Current password is incorrect.");
                }
                if (newPass.length() < 6) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "New password must be at least 6 characters.");
                }
                user.setPasswordHash(passwordEncoder.encode(newPass));
            }
        }

        return userToMap(userRepo.save(user));
    }

    public static Map<String, Object> userToMap(User u) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", u.getId());
        map.put("name", u.getName());
        map.put("email", u.getEmail());
        map.put("role", u.getRole());
        map.put("active", u.isActive());
        map.put("createdAt", u.getCreatedAt());
        return map;
    }
}
