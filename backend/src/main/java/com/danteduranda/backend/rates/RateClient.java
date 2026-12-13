package com.danteduranda.backend.rates;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.Map;

/** Az ExchangeRate-API kliense (https://www.exchangerate-api.com/docs/standard-requests). */
@Component
public class RateClient {

    private final RestClient client;
    private final String apiKey;

    public RateClient(RatesProperties properties) {
        var requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(Duration.ofSeconds(2));
        requests.setReadTimeout(Duration.ofSeconds(5));
        this.client = RestClient.builder().baseUrl(properties.url()).requestFactory(requests).build();
        this.apiKey = properties.apiKey() == null || properties.apiKey().isBlank() ? "no-key" : properties.apiKey();
    }

    public Map<String, BigDecimal> latest(String base) {
        Response response = client.get().uri("/v6/{key}/latest/{base}", apiKey, base).retrieve().body(Response.class);
        if (response == null || !"success".equals(response.result()) || response.rates() == null) {
            throw new IllegalStateException("invalid-rate-response");
        }
        return response.rates();
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record Response(String result, @JsonProperty("conversion_rates") Map<String, BigDecimal> rates) {
    }
}
