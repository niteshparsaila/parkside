// API index for the backend release. The parking page replaces this route.
export function GET() {
  return Response.json({
    service: 'Parkside',
    readiness: '/api/ready',
    availability: '/api/availability',
    bookings: '/api/bookings',
  })
}
