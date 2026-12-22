package com.nikolat24.geometry.app;

import static org.junit.jupiter.api.Assertions.*;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class GeometryLabAppTest {
  private final ByteArrayOutputStream output = new ByteArrayOutputStream();
  private final ByteArrayOutputStream errors = new ByteArrayOutputStream();

  private int run(String... args) {
    return GeometryLabApp.run(args, new PrintStream(output), new PrintStream(errors));
  }

  @Test
  void defaultDemoReachesTheTriangleExample() {
    assertEquals(0, run());
    String text = output.toString(StandardCharsets.UTF_8);
    assertTrue(text.contains("vertices=5, area=18.0"));
    assertTrue(text.stripTrailing().endsWith("Triangle area example: 6.0"));
    assertEquals(0, errors.size());
  }

  @Test
  void acceptsParenthesesExponentsAndRepeatedPoints() {
    assertEquals(0, run("(.0,0); +4e0,0; 1,1; 0,3; 4,0"));
    String text = output.toString(StandardCharsets.UTF_8);
    assertTrue(text.contains("Hull: 0.0,0.0;4.0,0.0;0.0,3.0"));
    assertTrue(text.contains("vertices=3, area=6.0, perimeter=12.0"));
    assertFalse(text.contains("example"));
  }

  @ParameterizedTest
  @ValueSource(strings = {"", "0,0;1,1", "0,0;1,1;2,2", "0,0;0,0;0,0", "0,0;1,1;2,0;"})
  void invalidHullDoesNotPrintAPartialResult(String input) {
    assertEquals(2, run(input));
    assertEquals(0, output.size());
    assertTrue(errors.size() > 0);
  }

  @Test
  void errorIdentifiesTheOffendingPoint() {
    assertEquals(2, run("0,0;1,1;2,wrong"));
    assertEquals("Point 3: Expected a decimal number for y", errors.toString().strip());
  }

  @Test
  void helpIsNotAnError() {
    assertEquals(0, run("--help"));
    assertTrue(output.toString().contains("Usage:"));
    assertTrue(output.toString().contains("--gui"));
    assertEquals(0, errors.size());
  }

  @Test
  void extraArgumentsAreRejected() {
    assertEquals(2, run("1,1", "0,0"));
    assertTrue(errors.toString().contains("Usage:"));
  }
}
