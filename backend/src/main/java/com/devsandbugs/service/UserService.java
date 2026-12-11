package com.devsandbugs.service;

import com.devsandbugs.exception.ApiException;
import com.devsandbugs.model.Role;
import com.devsandbugs.model.User;
import com.devsandbugs.repository.UserRepository;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepo;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepo, PasswordEncoder passwordEncoder) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listUsers(User actor) {
        if (actor.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only administrators can view the user list.");
        }
        return userRepo.findAll().stream().map(AuthService::userToMap).toList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listDirectory(User actor) {
        if (actor.getRole() != Role.ADMIN && actor.getRole() != Role.MANAGER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only admins and managers can view the directory.");
        }
        return userRepo.findByActiveTrue().stream().map(AuthService::userToMap).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getUser(User actor, Long id) {
        if (actor.getRole() != Role.ADMIN && !actor.getId().equals(id)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You cannot view this user.");
        }
        User user = userRepo.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User #" + id + " not found."));
        return AuthService.userToMap(user);
    }

    @Transactional
    public Map<String, Object> createUser(User actor, Map<String, Object> body) {
        if (actor.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only administrators can create users.");
        }

        String name = str(body.get("name"));
        String email = str(body.get("email")).toLowerCase();
        String password = body.get("password") != null ? body.get("password").toString() : "";
        Role role = parseRole(body.get("role"));

        if (name.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Name must be at least 2 characters.");
        }
        if (email.isEmpty() || !email.contains("@")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Valid email is required.");
        }
        if (password.length() < 6) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password must be at least 6 characters.");
        }
        if (userRepo.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "Email already exists: " + email);
        }

        User user = new User();
        user.setName(name);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(role);
        user.setActive(true);
        return AuthService.userToMap(userRepo.save(user));
    }

    @Transactional
    public Map<String, Object> updateUser(User actor, Long id, Map<String, Object> body) {
        if (actor.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only administrators can update users.");
        }
        User user = userRepo.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User #" + id + " not found."));

        if (body.get("name") != null) {
            String name = str(body.get("name"));
            if (name.length() < 2) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Name must be at least 2 characters.");
            }
            user.setName(name);
        }
        if (body.get("email") != null) {
            String email = str(body.get("email")).toLowerCase();
            if (email.isEmpty() || !email.contains("@")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Valid email is required.");
            }
            if (!email.equalsIgnoreCase(user.getEmail()) && userRepo.existsByEmailIgnoreCase(email)) {
                throw new ApiException(HttpStatus.CONFLICT, "Email already in use: " + email);
            }
            user.setEmail(email);
        }
        if (body.get("role") != null) {
            user.setRole(parseRole(body.get("role")));
        }
        if (body.get("password") != null) {
            String password = body.get("password").toString();
            if (!password.isBlank()) {
                if (password.length() < 6) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Password must be at least 6 characters.");
                }
                user.setPasswordHash(passwordEncoder.encode(password));
            }
        }

        return AuthService.userToMap(userRepo.save(user));
    }

    @Transactional
    public Map<String, Object> updateStatus(User actor, Long id, Map<String, Object> body) {
        if (actor.getRole() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only administrators can change account status.");
        }
        if (!(body.get("active") instanceof Boolean active)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Boolean 'active' field is required.");
        }
        if (actor.getId().equals(id) && !active) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Administrators cannot deactivate themselves.");
        }

        User user = userRepo.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User #" + id + " not found."));
        user.setActive(active);
        return AuthService.userToMap(userRepo.save(user));
    }

    private String str(Object val) {
        return val != null ? val.toString().trim() : "";
    }

    private Role parseRole(Object val) {
        if (val == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Role is required.");
        }
        try {
            return Role.valueOf(val.toString().trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid role.");
        }
    }
}
