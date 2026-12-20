package com.springservice.directory;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.springservice.directory.DirectoryQuery.*;
import com.springservice.directory.InstructorStudentRepository.*;

@Service
@Transactional(readOnly = true)
class InstructorStudentService {
    private final InstructorStudentRepository repository;

    InstructorStudentService(InstructorStudentRepository repository) {
        this.repository = repository;
    }

    List<Option> published(String instructorId) {
        return repository.published(instructorId);
    }

    Page<Student> students(String instructorId, String courseId, DirectoryQuery query, Status status) {
        requireAccess(instructorId, courseId);
        return repository.students(courseId, query, status);
    }

    Summary summary(String instructorId, String courseId) {
        requireAccess(instructorId, courseId);
        return repository.summary(courseId);
    }

    private void requireAccess(String instructorId, String courseId) {
        if (!repository.canAccess(instructorId, courseId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Published course not found");
        }
    }
}
