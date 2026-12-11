package com.devsandbugs;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.devsandbugs.model.*;
import com.devsandbugs.repository.*;
import com.devsandbugs.service.*;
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
class IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private AuthService authService;
    @Autowired private ProjectService projectService;
    @Autowired private BugService bugService;
    @Autowired private DashboardService dashboardService;
    @Autowired private UserRepository userRepo;
    @Autowired private ProjectRepository projectRepo;
    @Autowired private ProjectMemberRepository memberRepo;
    @Autowired private BugRepository bugRepo;
    @Autowired private CommentRepository commentRepo;
    @Autowired private BugHistoryRepository historyRepo;
    @Autowired private PasswordEncoder passwordEncoder;

    private User admin;
    private User member;
    private Project project;

    @BeforeEach
    void setup() {
        historyRepo.deleteAll();
        commentRepo.deleteAll();
        bugRepo.deleteAll();
        memberRepo.deleteAll();
        projectRepo.deleteAll();
        userRepo.deleteAll();

        admin = saveUser("Mashaal", "admin@test.local", Role.ADMIN);
        member = saveUser("Muiz", "member@test.local", Role.MEMBER);

        project = new Project();
        project.setName("Billing Core");
        project.setDescription("Payment engine");
        project.setCreatedBy(admin);
        project.setActive(true);
        project = projectRepo.save(project);

        ProjectMember pm = new ProjectMember();
        pm.setProject(project);
        pm.setUser(member);
        memberRepo.save(pm);
    }

    private User saveUser(String name, String email, Role role) {
        User u = new User();
        u.setName(name);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode("Pass@123"));
        u.setRole(role);
        u.setActive(true);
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
    void springContextWiresBeansAndHealthEndpointWorks() throws Exception {
        assertNotNull(authService);
        assertNotNull(projectService);
        assertNotNull(bugService);
        assertNotNull(dashboardService);

        mockMvc.perform(get("/api/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void authMeAndProjectToggleActiveWork() throws Exception {
        String adminToken = login("admin@test.local");

        mockMvc.perform(get("/api/auth/me")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value("admin@test.local"));

        mockMvc.perform(put("/api/projects/" + project.getId())
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"active\":false}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.active").value(false));
    }

    @Test
    void bugSearchByKeyAndCommentsPersist() throws Exception {
        String memberToken = login("member@test.local");

        MvcResult created = mockMvc.perform(post("/api/bugs")
                .header("Authorization", "Bearer " + memberToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Invoice rounding bug\",\"description\":\"Off by 0.01\",\"projectId\":" + project.getId() + ",\"severity\":\"HIGH\",\"priority\":\"HIGH\"}"))
            .andExpect(status().isCreated())
            .andReturn();

        JsonNode bugNode = objectMapper.readTree(created.getResponse().getContentAsString());
        long bugId = bugNode.get("id").asLong();
        String bugKey = bugNode.get("bugKey").asText();

        mockMvc.perform(get("/api/bugs")
                .header("Authorization", "Bearer " + memberToken)
                .param("search", bugKey))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalElements").value(1));

        mockMvc.perform(post("/api/bugs/" + bugId + "/comments")
                .header("Authorization", "Bearer " + memberToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"content\":\"Confirmed on local build.\"}"))
            .andExpect(status().isCreated());

        mockMvc.perform(get("/api/bugs/" + bugId + "/comments")
                .header("Authorization", "Bearer " + memberToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));
    }
}
