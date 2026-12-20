package com.springservice.directory;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import com.springservice.directory.DirectoryQuery.*;
import com.springservice.directory.InstructorStudentRepository.*;

@RestController
@RequestMapping("/api/instructor/courses")
class InstructorStudentController {
    private final InstructorStudentService service;

    InstructorStudentController(InstructorStudentService service) {
        this.service = service;
    }

    @GetMapping("/published")
    List<Option> published(@AuthenticationPrincipal Jwt jwt) {
        return service.published(jwt.getSubject());
    }

    @GetMapping("/{courseId}/students")
    Page<Student> students(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId,
            @RequestParam(required = false) String search, @RequestParam(required = false) Status status,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
        return service.students(jwt.getSubject(), courseId, new DirectoryQuery(search, page, size), status);
    }

    @GetMapping("/{courseId}/students/summary")
    Summary summary(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId) {
        return service.summary(jwt.getSubject(), courseId);
    }
}
