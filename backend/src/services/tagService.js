export function deriveTags({ intake, appointments, reviews }) {
  const tags = [];

  if (intake) {
    intake.painPoints.forEach((painPoint) => {
      tags.push({ tagType: 'body_need', tagValue: painPoint, source: 'intake' });
    });
    tags.push({ tagType: 'spending_power', tagValue: intake.budgetLevel, source: 'intake' });
    tags.push({
      tagType: 'price_sensitivity',
      tagValue: intake.budgetLevel === 'low' ? 'high' : 'normal',
      source: 'intake'
    });
  }

  const completedCount = appointments.filter((item) => item.status === 'completed').length;
  tags.push({
    tagType: 'visit_frequency',
    tagValue: completedCount >= 3 ? 'high_frequency' : completedCount >= 1 ? 'new_repeatable' : 'new',
    source: 'appointment'
  });

  if (reviews.length > 0) {
    const averageRating = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
    tags.push({
      tagType: 'satisfaction',
      tagValue: averageRating >= 4 ? 'satisfied' : 'complaint_risk',
      source: 'review'
    });
  }

  const latestAppointment = appointments.at(-1);
  if (latestAppointment?.status === 'completed') {
    tags.push({ tagType: 'churn_risk', tagValue: 'followup_required', source: 'followup' });
  }

  return tags;
}
