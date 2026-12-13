package com.danteduranda.backend.controller;

import com.danteduranda.backend.entity.Contact;
import com.danteduranda.backend.entity.User;
import com.danteduranda.backend.repository.ContactRepository;
import com.danteduranda.backend.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api")
public class ProfileController {

    private final UserRepository userRepository;
    private final ContactRepository contactRepository;

    public ProfileController(UserRepository userRepository, ContactRepository contactRepository) {
        this.userRepository = userRepository;
        this.contactRepository = contactRepository;
    }

    private Optional<User> currentUser() {
        if (SecurityContextHolder.getContext() == null || SecurityContextHolder.getContext().getAuthentication() == null) {
            return Optional.empty();
        }

        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        if (email == null || email.isBlank()) return Optional.empty();
        return userRepository.findByEmail(email);
    }

    @GetMapping("/profile")
    public ResponseEntity<?> getProfile() {
        return currentUser()
                .map(user -> {
                    Map<String, Object> payload = new LinkedHashMap<>();
                    payload.put("email", user.getEmail());
                    payload.put("username", user.getUsername());
                    payload.put("foreName", user.getForeName());
                    payload.put("surName", user.getSurName());
                    payload.put("phoneNumber", user.getPhoneNumber());
                    payload.put("profilePicture", user.getProfilePicture());
                    payload.put("language", normalizeLanguage(user.getLanguage()));
                    return ResponseEntity.ok(payload);
                })
                .orElseGet(() -> ResponseEntity.status(401).build());
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(@RequestBody Map<String, String> body) {
        Optional<User> ou = currentUser();
        if (ou.isEmpty()) return ResponseEntity.status(401).build();

        User user = ou.get();
        if (body.containsKey("name") && body.get("name") != null && !body.get("name").isBlank()) {
            user.setForeName(body.get("name"));
        }
        if (body.containsKey("phoneNumber")) {
            user.setPhoneNumber(body.get("phoneNumber"));
        }
        if (body.containsKey("language") && body.get("language") != null && !body.get("language").isBlank()) {
            String lang = body.get("language").trim().toLowerCase(Locale.ROOT);
            if ("en".equals(lang) || "hu".equals(lang)) {
                user.setLanguage(lang);
            }
        }

        userRepository.save(user);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/profile/picture")
    public ResponseEntity<?> updatePicture(@RequestBody Map<String, String> body) {
        Optional<User> ou = currentUser();
        if (ou.isEmpty()) return ResponseEntity.status(401).build();
        User user = ou.get();
        String picture = body.get("pictureBase64");
        user.setProfilePicture(picture);
        userRepository.save(user);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/users/search")
    public ResponseEntity<?> searchUsers(@RequestParam(required = false) String email, @RequestParam(required = false) String phone) {
        Optional<User> ou = currentUser();
        if (ou.isEmpty()) return ResponseEntity.status(401).build();
        User me = ou.get();

        Set<User> results = new LinkedHashSet<>();
        if (email != null && !email.isBlank()) {
            List<User> byEmail = userRepository.findByEmailContainingIgnoreCase(email);
            results.addAll(byEmail);
        }
        if (phone != null && !phone.isBlank()) {
            List<User> byPhone = userRepository.findByPhoneNumberContaining(phone);
            results.addAll(byPhone);
        }

        List<Map<String, Object>> out = new ArrayList<>();
        for (User u : results) {
            if (u.getId().equals(me.getId())) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", u.getId());
            item.put("email", u.getEmail());
            item.put("foreName", u.getForeName());
            item.put("surName", u.getSurName());
            item.put("phoneNumber", u.getPhoneNumber());
            item.put("profilePicture", u.getProfilePicture());
            out.add(item);
        }

        return ResponseEntity.ok(out);
    }

    @PostMapping("/contacts")
    public ResponseEntity<?> addContact(@RequestBody Map<String, String> body) {
        Optional<User> ou = currentUser();
        if (ou.isEmpty()) return ResponseEntity.status(401).build();
        User me = ou.get();

        String email = body.get("contactEmail");
        if (email == null || email.isBlank()) return ResponseEntity.badRequest().body(Map.of("message", "contactEmail required"));

        boolean alreadySaved = contactRepository.findByOwnerId(me.getId()).stream()
                .anyMatch(contact -> email.equalsIgnoreCase(contact.getContactEmail()));
        if (alreadySaved) {
            return ResponseEntity.ok().build();
        }

        Contact c = new Contact();
        c.setOwner(me);
        c.setContactEmail(email);
        c.setContactName(body.get("contactName"));
        c.setContactPhone(body.get("contactPhone"));
        c.setContactPicture(body.get("contactPicture"));

        contactRepository.save(c);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/contacts")
    public ResponseEntity<?> myContacts() {
        Optional<User> ou = currentUser();
        if (ou.isEmpty()) return ResponseEntity.status(401).build();
        User me = ou.get();

        List<Contact> contacts = contactRepository.findByOwnerId(me.getId());
        List<Map<String,Object>> out = new ArrayList<>();
        for (Contact c : contacts) {
            User liveUser = userRepository.findByEmail(c.getContactEmail()).orElse(null);
            String livePicture = liveUser != null ? liveUser.getProfilePicture() : null;

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", c.getId());
            item.put("email", c.getContactEmail());
            item.put("name", c.getContactName() != null ? c.getContactName() : (liveUser != null ? liveUser.getForeName() + " " + liveUser.getSurName() : null));
            item.put("phone", c.getContactPhone());
            item.put("picture", livePicture != null ? livePicture : c.getContactPicture());
            item.put("profilePicture", livePicture != null ? livePicture : c.getContactPicture());
            out.add(item);
        }

        return ResponseEntity.ok(out);
    }

    private static String normalizeLanguage(String stored) {
        if (stored == null || stored.isBlank()) {
            return "hu";
        }
        String s = stored.trim().toLowerCase(Locale.ROOT);
        return "en".equals(s) ? "en" : "hu";
    }
}



