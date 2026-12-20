package com.springservice.directory;

import java.util.List;

import org.springframework.web.bind.annotation.*;

import com.springservice.directory.AdminCourseRepository.*;
import com.springservice.directory.DirectoryQuery.*;

@RestController
@RequestMapping("/api/admin/courses")
class AdminCourseController {
    private final AdminCourseService service;

    AdminCourseController(AdminCourseService service) {
        this.service = service;
    }

    @GetMapping
    Page<Course> list(@RequestParam(required = false) String search,
            @RequestParam(required = false) Status status,
            @RequestParam(required = false) String categoryId,
            @RequestParam(defaultValue = "CREATED") Sort sort,
            @RequestParam(defaultValue = "DESC") Direction direction,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
        return service.list(new DirectoryQuery(search, page, size), status, categoryId, sort, direction);
    }

    @GetMapping("/categories")
    List<Option> categories() {
        return service.categories();
    }

    @GetMapping("/{courseId}")
    Details details(@PathVariable String courseId) {
        return service.details(courseId);
    }
}
