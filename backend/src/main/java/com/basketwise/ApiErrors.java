package com.basketwise;

import com.fasterxml.jackson.databind.JsonMappingException;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.stream.Collectors;

@RestControllerAdvice
public class ApiErrors {
    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<?> bad(IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<?> validation(MethodArgumentNotValidException e) {
        return ResponseEntity.badRequest()
                .body(
                        Map.of(
                                "message",
                                e.getBindingResult().getFieldErrors().stream()
                                        .map(x -> x.getField() + ": " + x.getDefaultMessage())
                                        .findFirst()
                                        .orElse("Invalid input")));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> status(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode())
                .body(
                        Map.of(
                                "message",
                                e.getReason() == null ? "Resource not found" : e.getReason()));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<?> conflict() {
        return ResponseEntity.status(409)
                .body(Map.of("message", "Record conflicts with an existing record"));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<?> malformed(HttpMessageNotReadableException e) {
        String field =
                e.getCause() instanceof JsonMappingException mapping
                        ? mapping.getPath().stream()
                                .map(
                                        r ->
                                                r.getFieldName() != null
                                                        ? "." + r.getFieldName()
                                                        : "[" + r.getIndex() + "]")
                                .collect(Collectors.joining())
                                .replaceFirst("^\\.", "")
                        : "";
        return ResponseEntity.badRequest()
                .body(
                        Map.of(
                                "message",
                                field.isEmpty()
                                        ? "Request contains an invalid value"
                                        : field + ": invalid value"));
    }

    @ExceptionHandler({
        MethodArgumentTypeMismatchException.class,
        MissingServletRequestParameterException.class
    })
    ResponseEntity<?> query() {
        return ResponseEntity.badRequest()
                .body(
                        Map.of(
                                "message",
                                "A required query or path parameter is missing or invalid"));
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<?> unexpected(Exception e) {
        // Spring MVC's own client errors (unknown route, wrong method, bad media type) keep
        // their 4xx status instead of being reported as server failures.
        if (e instanceof ErrorResponse error && error.getStatusCode().is4xxClientError())
            return ResponseEntity.status(error.getStatusCode())
                    .body(
                            Map.of(
                                    "message",
                                    error.getStatusCode().value() == 404
                                            ? "Resource not found"
                                            : error.getStatusCode().value() == 405
                                                    ? "Method not supported for this resource"
                                                    : "Request could not be processed"));
        org.slf4j.LoggerFactory.getLogger(ApiErrors.class).error("Request failed", e);
        return ResponseEntity.status(500)
                .body(Map.of("message", "Unable to complete this request. Please try again."));
    }
}
