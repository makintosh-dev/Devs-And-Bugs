package com.devsandbugs;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.devsandbugs.model.*;
import com.devsandbugs.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
class SystemAndFaultTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepo;
    @Autowired private ProjectRepository projectRepo;
    @Autowired private ProjectMemberRepository memberRepo;
    @Autowired private BugRepository bugRepo;
    @Autowired private CommentRepository commentRepo;
    @Autowired private BugHistoryRepository historyRepo;
    @Autowired private PasswordEncoder passwordEncoder;

    private User admin;
    private User manager;
    private User member;
    private User outsider;

    @BeforeEach
    void setup() {
        historyRepo.deleteAll();
        commentRepo.deleteAll();
        bugRepo.deleteAll();
        memberRepo.deleteAll();
        projectRepo.deleteAll();
        userRepo.deleteAll();

        admin = saveUser("Mashaal", "admin@sys.local", Role.ADMIN, true);
        manager = saveUser("Manager", "manager@sys.local", Role.MANAGER, true);
        member = saveUser("Muiz", "member@sys.local", Role.MEMBER, true);
        outsider = saveUser("Outsider", "outsider@sys.local", Role.MEMBER, true);
    }

    private User saveUser(String name, String email, Role role, boolean active) {
        User u = new User();
        u.setName(name);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode("Pass@123"));
        u.setRole(role);
        u.setActive(active);
        return userRepo.save(u);
    }

    private String login(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"Pass@123\"}"))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode node = objectMapper.readTree(res.getResponse().getContentAsString());
        return node.get("token").asText();
    }

    @Test
    void systemTestEndToEndBugLifecycle() throws Exception {
        String adminToken = login("admin@sys.local");
        String managerToken = login("manager@sys.local");
        String memberToken = login("member@sys.local");

        MvcResult projRes = mockMvc.perform(post("/api/projects")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Portal\",\"description\":\"Main web portal\"}"))
            .andExpect(status().isCreated())
            .andReturn();
        long projectId = objectMapper.readTree(projRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/projects/" + projectId + "/members")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"userId\":" + manager.getId() + "}"))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/projects/" + projectId + "/members")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"userId\":" + member.getId() + "}"))
            .andExpect(status().isCreated());

        MvcResult bugRes = mockMvc.perform(post("/api/bugs")
                .header("Authorization", "Bearer " + memberToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Login button misaligned\",\"description\":\"CSS issue\",\"projectId\":" + projectId + ",\"severity\":\"LOW\",\"priority\":\"LOW\"}"))
            .andExpect(status().isCreated())
            .andReturn();
        long bugId = objectMapper.readTree(bugRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/bugs/" + bugId + "/assign")
                .header("Authorization", "Bearer " + managerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"assigneeId\":" + member.getId() + "}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ASSIGNED"));

        mockMvc.perform(patch("/api/bugs/" + bugId + "/status")
                .header("Authorization", "Bearer " + memberToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"IN_PROGRESS\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(patch("/api/bugs/" + bugId + "/status")
                .header("Authorization", "Bearer " + memberToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"FIXED\"}"))
            .andExpect(status().isOk());

        mockMvc.perform(patch("/api/bugs/" + bugId + "/status")
                .header("Authorization", "Bearer " + managerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"CLOSED\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CLOSED"));

        mockMvc.perform(get("/api/dashboard/summary")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalProjects").value(1))
            .andExpect(jsonPath("$.totalBugs").value(1));
    }

    @Test
    void faultTestsHandleBadInputsAndUnauthorizedActions() throws Exception {
        String outsiderToken = login("outsider@sys.local");

        mockMvc.perform(get("/api/bugs")).andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{bad json"))
            .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"admin@sys.local\",\"password\":\"wrong\"}"))
            .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/bugs/99999")
                .header("Authorization", "Bearer " + outsiderToken))
            .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/projects")
                .header("Authorization", "Bearer " + outsiderToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Blocked\",\"description\":\"No access\"}"))
            .andExpect(status().isForbidden());
    }
}
