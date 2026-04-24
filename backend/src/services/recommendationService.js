const painPointWeights = {
  shoulder_neck: ['shoulder', 'sleep'],
  lower_back: ['lower_back', 'full_body'],
  legs: ['legs', 'full_body'],
  sleep: ['sleep', 'head'],
  full_body: ['full_body', 'sleep']
};

export function recommendServices(input, services) {
  return services
    .map((service) => {
      const painScore = input.painPoints.reduce((score, painPoint) => {
        const matchedTags = painPointWeights[painPoint] || [];
        return score + matchedTags.filter((tag) => service.tags.includes(tag)).length * 35;
      }, 0);
      const budgetScore = scoreBudget(input.budgetLevel, service.price);
      const timeScore = service.durationMinutes <= input.availableMinutes ? 20 : -50;
      return {
        serviceId: service.id,
        serviceName: service.name,
        price: service.price,
        durationMinutes: service.durationMinutes,
        score: painScore + budgetScore + timeScore,
        reason: buildReason(input, service)
      };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);
}

function scoreBudget(budgetLevel, price) {
  if (budgetLevel === 'low') return price <= 129 ? 25 : -20;
  if (budgetLevel === 'medium') return price <= 199 ? 25 : 5;
  return 20;
}

function buildReason(input, service) {
  const timeText = service.durationMinutes <= input.availableMinutes ? '符合本次可用时间' : '时间略长';
  const budgetText = input.budgetLevel === 'low' ? '价格友好' : '预算匹配';
  return `${budgetText}，${timeText}，适合当前疲劳问题`;
}
