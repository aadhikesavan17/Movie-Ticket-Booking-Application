package com.cinebook.bookingservice.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

@Configuration
public class RestClientConfig {

    @Bean
    public RestClient movieServiceRestClient(@Value("${services.movie-service-url}") String movieServiceUrl) {
        return RestClient.builder()
                .baseUrl(movieServiceUrl)
                .build();
    }
}