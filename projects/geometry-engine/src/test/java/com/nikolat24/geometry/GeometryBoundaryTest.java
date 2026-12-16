package com.nikolat24.geometry;

import static org.junit.jupiter.api.Assertions.*;

import com.nikolat24.geometry.algorithms.GeometryAlgorithms;
import com.nikolat24.geometry.io.GeometryParser;
import com.nikolat24.geometry.io.GeometrySerializer;
import com.nikolat24.geometry.model.Line2D;
import com.nikolat24.geometry.model.Point2D;
import com.nikolat24.geometry.model.Polygon;
import com.nikolat24.geometry.model.Triangle;
import com.nikolat24.geometry.model.Vector2D;
import com.nikolat24.geometry.util.GeometryException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class GeometryBoundaryTest {
  private static final Point2D ORIGIN = new Point2D(0, 0);

  @Test
  void allDuplicatePointsHaveOneHullVertex() {
    assertEquals(
        List.of(ORIGIN),
        GeometryAlgorithms.convexHull(List.of(ORIGIN, new Point2D(-0.0, 0.0), ORIGIN)));
    assertEquals(List.of(), GeometryAlgorithms.convexHull(List.of()));
  }

  @Test
  void collinearPointsReduceToTheTwoEndpoints() {
    Point2D end = new Point2D(2, 2);
    assertEquals(
        List.of(ORIGIN, end),
        GeometryAlgorithms.convexHull(List.of(end, new Point2D(1, 1), ORIGIN, end)));

    Point2D middle = new Point2D(0.1, 0.3), tip = new Point2D(0.3, 0.9);
    assertEquals(0.0, GeometryAlgorithms.orientation(ORIGIN, middle, tip));
    assertEquals(List.of(ORIGIN, tip), GeometryAlgorithms.convexHull(List.of(ORIGIN, middle, tip)));
    // A genuinely thin triangle is still a triangle for the hull, even below 1e-9.
    Point2D offset = new Point2D(0.1, Math.nextDown(0.3));
    assertEquals(
        List.of(ORIGIN, offset, tip), GeometryAlgorithms.convexHull(List.of(ORIGIN, offset, tip)));
  }

  @Test
  void decimalLinesHaveNoAreaAtEitherScale() {
    for (String line : List.of("0,0;0.1,0.3;0.3,0.9", "0,0;10000.1,30000.3;30000.3,90000.9")) {
      List<Point2D> ring = GeometryParser.points(line);
      Point2D a = ring.get(0), b = ring.get(1), c = ring.get(2);
      assertEquals(0.0, GeometryAlgorithms.orientation(a, b, c));
      assertEquals(List.of(a, c), GeometryAlgorithms.convexHull(ring));
      assertTrue(GeometryAlgorithms.areCollinear(a, b, c));
      assertThrows(GeometryException.class, () -> new Triangle(a, b, c));
      Polygon flat = new Polygon(ring);
      assertEquals(0.0, flat.area());
      assertThrows(GeometryException.class, flat::centroid);
    }
  }

  @Test
  void nearCollinearDecimalTriangleRetainsItsSmallArea() {
    List<Point2D> ring = GeometryParser.points("0,0;10000.1,30000.3;30000.3,90000.90000000001");
    Point2D a = ring.get(0), b = ring.get(1), c = ring.get(2);
    assertFalse(GeometryAlgorithms.areCollinear(a, b, c));
    assertEquals(ring, GeometryAlgorithms.convexHull(ring));
    Polygon polygon = new Polygon(ring);
    assertEquals(5.00005e-8, polygon.area(), 1e-20);
    assertEquals(polygon.area(), new Triangle(a, b, c).area());
    assertEquals(40000.4 / 3, polygon.centroid().x(), 1e-11);
    assertEquals(40000.4, polygon.centroid().y(), 1e-11);
  }

  @Test
  void areaCentroidIsIndependentOfVertexOrder() {
    List<Point2D> ring = new ArrayList<>(GeometryParser.points("0,0;4,0;4,2;0,1"));
    for (int pass = 0; pass < 2; pass++) {
      Polygon trapezoid = new Polygon(ring);
      assertEquals(6, trapezoid.area(), 1e-12);
      assertEquals(20.0 / 9, trapezoid.centroid().x(), 1e-12);
      assertEquals(7.0 / 9, trapezoid.centroid().y(), 1e-12);
      Collections.reverse(ring);
    }
    Polygon flat = new Polygon(GeometryParser.points("0,0;1,1;2,2"));
    assertThrows(GeometryException.class, flat::centroid);
  }

  @Test
  void changingDirectionLengthDoesNotChangeTheLine() {
    Point2D at = new Point2D(2, 3);
    for (double scale : new double[] {1e-20, -1, 1e200}) {
      Line2D horizontal = new Line2D(ORIGIN, new Vector2D(scale, 0));
      Line2D vertical = new Line2D(at, new Vector2D(0, scale));
      assertFalse(horizontal.isParallel(vertical));
      assertEquals(
          new Point2D(2, 0), GeometryAlgorithms.intersection(horizontal, vertical).orElseThrow());
      assertEquals(new Point2D(2, 0), horizontal.projection(at));
      assertEquals(3, horizontal.distanceTo(at), 1e-12);
      assertTrue(horizontal.isParallel(new Line2D(at, new Vector2D(1, 0))));
    }
  }

  @Test
  void serializedCoordinatesRoundTripAndExtraSeparatorsAreRejected() {
    List<Point2D> ring = GeometryParser.points("(0,0);(4,0);(0,3)");
    assertEquals(ring, GeometryParser.points(GeometrySerializer.polygon(new Polygon(ring))));
    assertThrows(IllegalArgumentException.class, () -> GeometryParser.point("(0,0"));
    assertThrows(GeometryException.class, () -> GeometryParser.point("0,0,"));
    assertThrows(GeometryException.class, () -> GeometryParser.points("0,0;"));
  }
}
