package com.springservice.directory;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.springservice.directory.AdminCourseRepository.*;
import com.springservice.directory.DirectoryQuery.*;

@Service
@Transactional(readOnly = true)
class AdminCourseService {
    private final AdminCourseRepository repository;

    AdminCourseService(AdminCourseRepository repository) {
        this.repository = repository;
    }

    Page<Course> list(DirectoryQuery query, Status status, String categoryId, Sort sort, Direction direction) {
        return repository.list(query, status, categoryId, sort, direction);
    }

    List<Option> categories() {
        return repository.categories();
    }

    Details details(String id) {
        return repository.details(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found"));
    }
}
